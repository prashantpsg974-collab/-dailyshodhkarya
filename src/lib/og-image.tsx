import { createClient as createSupabaseAnonClient } from "@supabase/supabase-js";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { NextResponse } from "next/server";
import {
  CANONICAL_SITE_HOST,
  formatShortEnglishDate,
  getEditionOgPreviewStoragePath,
  getEditionPreviewStoragePath,
  getTodayIsoIST,
} from "@/lib/epaper-data";
import {
  EDITION_READER_COLUMNS,
  EPAPERS_BUCKET,
  EditionRecord,
  NEWS_BRIEF_COLUMNS,
  NewsBriefRecord,
  getSupabaseEnv,
  isSupabaseConfigured,
} from "@/lib/supabase/config";

let cachedLogoDataUrl: string | null = null;
let cachedDevanagariFont: ArrayBuffer | null = null;

async function getLogoDataUrl(): Promise<string | null> {
  if (cachedLogoDataUrl) return cachedLogoDataUrl;
  try {
    const filePath = path.join(process.cwd(), "public", "images", "logo.jpg");
    const buf = await readFile(filePath);
    cachedLogoDataUrl = `data:image/jpeg;base64,${buf.toString("base64")}`;
    return cachedLogoDataUrl;
  } catch {
    return null;
  }
}

async function getDevanagariFont(): Promise<ArrayBuffer | null> {
  if (cachedDevanagariFont) return cachedDevanagariFont;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1600);
    // Static (non-variable) Noto Sans Devanagari WOFF — Satori crashes on variable fonts (fvar table)
    const res = await fetch(
      "https://cdn.jsdelivr.net/npm/@fontsource/noto-sans-devanagari@5.2.5/files/noto-sans-devanagari-devanagari-700-normal.woff",
      { signal: controller.signal, cache: "force-cache" }
    ).finally(() => clearTimeout(timer));

    if (!res.ok) return null;
    const buf = await res.arrayBuffer();
    if (buf.byteLength > 10000) {
      cachedDevanagariFont = buf;
      return cachedDevanagariFont;
    }
    return null;
  } catch {
    return null;
  }
}

export function getPublicPagePreviewUrl(
  supabaseUrl: string,
  publishDate: string,
  pageNumber: number
): string {
  const storagePath = getEditionPreviewStoragePath(publishDate, pageNumber);
  return `${supabaseUrl.replace(/\/+$/, "")}/storage/v1/object/public/${EPAPERS_BUCKET}/${storagePath}`;
}

interface UploadedPreviewImage {
  buffer: Buffer;
  contentType: string;
  dataUrl: string;
  width: number | null;
  height: number | null;
}

function readImageDimensionsFromBuffer(
  buf: Buffer,
  contentType: string
): { width: number | null; height: number | null } {
  try {
    if (
      contentType.includes("png") &&
      buf.byteLength >= 24 &&
      buf[0] === 0x89 &&
      buf[1] === 0x50
    ) {
      return {
        width: buf.readUInt32BE(16),
        height: buf.readUInt32BE(20),
      };
    }

    // Parse JPEG SOF0/SOF1/SOF2 frame header for exact aspect ratio
    if (buf.byteLength >= 4 && buf[0] === 0xff && buf[1] === 0xd8) {
      let offset = 2;
      while (offset + 8 < buf.byteLength) {
        if (buf[offset] !== 0xff) break;
        const marker = buf[offset + 1];
        if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
          const height = buf.readUInt16BE(offset + 5);
          const width = buf.readUInt16BE(offset + 7);
          return { width, height };
        }
        const segLen = buf.readUInt16BE(offset + 2);
        if (segLen < 2) break;
        offset += 2 + segLen;
      }
    }
  } catch {
    // Ignore parse failure
  }
  return { width: null, height: null };
}

async function tryFetchUploadedStorageImage(
  supabaseUrl: string,
  storagePath: string
): Promise<UploadedPreviewImage | null> {
  const publicUrl = `${supabaseUrl.replace(/\/+$/, "")}/storage/v1/object/public/${EPAPERS_BUCKET}/${storagePath}`;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    const res = await fetch(publicUrl, {
      cache: "no-store",
      signal: controller.signal,
    }).finally(() => clearTimeout(timer));

    if (!res.ok) return null;
    const contentType = res.headers.get("content-type") || "image/jpeg";
    if (!contentType.startsWith("image/")) return null;
    const arrayBuffer = await res.arrayBuffer();
    if (arrayBuffer.byteLength < 1024) return null;
    const buffer = Buffer.from(arrayBuffer);
    const dims = readImageDimensionsFromBuffer(buffer, contentType);
    return {
      buffer,
      contentType,
      dataUrl: `data:${contentType};base64,${buffer.toString("base64")}`,
      width: dims.width,
      height: dims.height,
    };
  } catch {
    return null;
  }
}

export async function buildOgImageResponse(
  rawDate: string | null | undefined,
  rawPage: number
): Promise<NextResponse> {
  const pageNumber =
    Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;

  let targetDate =
    rawDate && /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : getTodayIsoIST();
  let edition: EditionRecord | null = null;
  let briefs: NewsBriefRecord[] = [];
  let pagePreviewImage: UploadedPreviewImage | null = null;

  if (isSupabaseConfigured()) {
    try {
      const { url: supabaseUrl, anonKey } = getSupabaseEnv();
      const supabase = createSupabaseAnonClient(supabaseUrl, anonKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const { data: edData } =
        rawDate && /^\d{4}-\d{2}-\d{2}$/.test(rawDate)
          ? await supabase
              .from("editions")
              .select(EDITION_READER_COLUMNS)
              .eq("publish_date", rawDate)
              .maybeSingle()
          : await supabase
              .from("editions")
              .select(EDITION_READER_COLUMNS)
              .order("publish_date", { ascending: false })
              .limit(1)
              .maybeSingle();

      edition = (edData as EditionRecord | null) ?? null;
      if (edition?.publish_date) {
        targetDate = edition.publish_date;
      }

      if (supabaseUrl) {
        // 1. Prefer pre-cropped 800x600 JPEG top-fold preview (fastest & lightest for WhatsApp)
        const ogReady = await tryFetchUploadedStorageImage(
          supabaseUrl,
          getEditionOgPreviewStoragePath(targetDate, pageNumber)
        );
        if (ogReady) {
          return new NextResponse(new Uint8Array(ogReady.buffer), {
            status: 200,
            headers: {
              "Content-Type": ogReady.contentType,
              "Content-Length": String(ogReady.buffer.byteLength),
              "Cache-Control":
                "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400",
            },
          });
        }

        // 2. Otherwise try full-page preview JPEG
        pagePreviewImage = await tryFetchUploadedStorageImage(
          supabaseUrl,
          getEditionPreviewStoragePath(targetDate, pageNumber)
        );
      }

      if (!pagePreviewImage) {
        const { data: briefRows } = await supabase
          .from("news_briefs")
          .select(NEWS_BRIEF_COLUMNS)
          .order("published_at", { ascending: false })
          .limit(3);
        briefs = (briefRows as NewsBriefRecord[] | null) ?? [];
      }
    } catch {
      // Fall back cleanly to generated newspaper front-page card
    }
  }

  const toBufferedPngResponse = async (imgResp: ImageResponse) => {
    const pngBuffer = await imgResp.arrayBuffer();
    return new NextResponse(pngBuffer, {
      status: 200,
      headers: {
        "Content-Type": "image/png",
        "Content-Length": String(pngBuffer.byteLength),
        "Cache-Control":
          "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400",
      },
    });
  };

  // If full newspaper page preview exists in Supabase Storage, crop top fold cleanly at 1200x630 (y = 0)
  if (pagePreviewImage) {
    try {
      const natW = pagePreviewImage.width ?? 1200;
      const natH = pagePreviewImage.height ?? 1800;
      const drawWidth = 1200;
      const drawHeight = Math.max(630, Math.round((drawWidth * natH) / natW));

      const pageCard = new ImageResponse(
        (
          <div
            style={{
              width: "1200px",
              height: "630px",
              display: "flex",
              alignItems: "flex-start",
              justifyContent: "center",
              backgroundColor: "#ffffff",
              overflow: "hidden",
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={pagePreviewImage.dataUrl}
              alt="Dainik Shodhkarya ePaper"
              width={drawWidth}
              height={drawHeight}
              style={{
                width: `${drawWidth}px`,
                height: `${drawHeight}px`,
              }}
            />
          </div>
        ),
        {
          width: 1200,
          height: 630,
        }
      );
      return await toBufferedPngResponse(pageCard);
    } catch {
      // Fall through to generated newspaper card
    }
  }

  const [logoDataUrl, devanagariFont] = await Promise.all([
    getLogoDataUrl(),
    getDevanagariFont(),
  ]);

  const formattedDate = formatShortEnglishDate(targetDate);

  const renderCard = (useDevanagariFont: boolean) => {
    const canRenderDevanagari = useDevanagariFont && Boolean(devanagariFont);

    const fallbackLead = canRenderDevanagari
      ? briefs[0]?.title ||
        edition?.summary ||
        "जालना व मराठवाड्यातील आजच्या ताज्या घडामोडी व सविस्तर बातम्या"
      : `Dainik Shodhkarya E-Paper - ${formattedDate}`;

    const columnItems = canRenderDevanagari
      ? briefs.slice(1, 3).map((b) => b.title)
      : [];

    return new ImageResponse(
      (
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            backgroundColor: "#fdfbf7",
            border: "8px solid #e7e5e4",
            padding: "18px 22px",
            fontFamily: canRenderDevanagari
              ? "NotoSansDevanagari, sans-serif"
              : "sans-serif",
          }}
        >
          <div
            style={{
              width: "100%",
              height: "8px",
              backgroundColor: "#b91c1c",
              display: "flex",
            }}
          />

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: "#ffffff",
              padding: "10px 16px 8px",
              borderBottom: "2px solid #1c1917",
            }}
          >
            {logoDataUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={logoDataUrl}
                alt="Dainik Shodhkarya"
                width={303}
                height={112}
                style={{
                  width: "303px",
                  height: "112px",
                }}
              />
            ) : (
              <div
                style={{
                  fontSize: "44px",
                  fontWeight: 800,
                  color: "#b91c1c",
                  display: "flex",
                }}
              >
                DAINIK SHODHKARYA
              </div>
            )}

            <div
              style={{
                marginTop: "8px",
                width: "100%",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                backgroundColor: "#1c1917",
                color: "#ffffff",
                padding: "7px 16px",
                fontSize: "17px",
                fontWeight: 700,
                borderRadius: "5px",
              }}
            >
              <span>{formattedDate}</span>
              <span>{`Page ${pageNumber}`}</span>
              <span>{CANONICAL_SITE_HOST}</span>
            </div>
          </div>

          <div
            style={{
              marginTop: "12px",
              display: "flex",
              flexDirection: "column",
              backgroundColor: "#7f1d1d",
              color: "#ffffff",
              padding: "14px 18px",
              borderRadius: "7px",
            }}
          >
            <div
              style={{
                fontSize: "14px",
                color: "#fde68a",
                fontWeight: 700,
                marginBottom: "4px",
                display: "flex",
              }}
            >
              {edition?.title || "Main Edition"}
            </div>
            <div
              style={{
                fontSize: "24px",
                fontWeight: 800,
                lineHeight: 1.25,
                display: "flex",
              }}
            >
              {fallbackLead}
            </div>
          </div>

          <div
            style={{
              marginTop: "12px",
              flex: 1,
              display: "flex",
              gap: "14px",
            }}
          >
            <div
              style={{
                flex: 2,
                display: "flex",
                flexDirection: "column",
                backgroundColor: "#ffffff",
                border: "2px solid #d6d3d1",
                borderRadius: "7px",
                padding: "14px",
                justifyContent: "space-between",
              }}
            >
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "8px",
                }}
              >
                <div
                  style={{
                    fontSize: "18px",
                    fontWeight: 800,
                    color: "#1c1917",
                    display: "flex",
                  }}
                >
                  {canRenderDevanagari
                    ? "आजच्या प्रमुख ठळक बातम्या"
                    : `Today's Edition - ${formattedDate}`}
                </div>

                {columnItems.length > 0 ? (
                  columnItems.map((headline, idx) => (
                    <div
                      key={idx}
                      style={{
                        display: "flex",
                        paddingTop: "7px",
                        borderTop: "1px solid #e7e5e4",
                        fontSize: "17px",
                        fontWeight: 600,
                        color: "#292524",
                        lineHeight: 1.3,
                      }}
                    >
                      {`• ${headline}`}
                    </div>
                  ))
                ) : (
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: "10px",
                      marginTop: "4px",
                    }}
                  >
                    <div
                      style={{
                        height: "18px",
                        width: "94%",
                        backgroundColor: "#e7e5e4",
                        borderRadius: "4px",
                      }}
                    />
                    <div
                      style={{
                        height: "18px",
                        width: "84%",
                        backgroundColor: "#e7e5e4",
                        borderRadius: "4px",
                      }}
                    />
                  </div>
                )}
              </div>

              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  borderTop: "2px solid #e7e5e4",
                  paddingTop: "8px",
                  fontSize: "15px",
                  color: "#57534e",
                  fontWeight: 700,
                }}
              >
                <span>Jalna • Marathwada Digital E-Paper</span>
                <span style={{ color: "#b91c1c" }}>Read Full Paper →</span>
              </div>
            </div>

            <div
              style={{
                flex: 1,
                display: "flex",
                flexDirection: "column",
                justifyContent: "center",
                alignItems: "center",
                backgroundColor: "#fef2f2",
                border: "2px solid #fecaca",
                borderRadius: "7px",
                padding: "14px",
                textAlign: "center",
              }}
            >
              <div
                style={{
                  fontSize: "15px",
                  fontWeight: 800,
                  color: "#991b1b",
                  display: "flex",
                }}
              >
                DIGITAL EDITION
              </div>
              <div
                style={{
                  marginTop: "6px",
                  fontSize: "34px",
                  fontWeight: 800,
                  color: "#1c1917",
                  display: "flex",
                }}
              >
                {`P${pageNumber}`}
              </div>
              <div
                style={{
                  marginTop: "6px",
                  fontSize: "15px",
                  fontWeight: 700,
                  color: "#44403c",
                  display: "flex",
                }}
              >
                {formattedDate}
              </div>
              <div
                style={{
                  marginTop: "10px",
                  fontSize: "14px",
                  fontWeight: 800,
                  color: "#b91c1c",
                  display: "flex",
                }}
              >
                {CANONICAL_SITE_HOST}
              </div>
            </div>
          </div>
        </div>
      ),
      {
        width: 1200,
        height: 630,
        fonts:
          canRenderDevanagari && devanagariFont
            ? [
                {
                  name: "NotoSansDevanagari",
                  data: devanagariFont,
                  style: "normal",
                  weight: 700,
                },
              ]
            : undefined,
      }
    );
  };

  try {
    return await toBufferedPngResponse(renderCard(true));
  } catch {
    return await toBufferedPngResponse(renderCard(false));
  }
}
