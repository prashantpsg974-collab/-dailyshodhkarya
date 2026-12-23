import { createClient as createSupabaseAnonClient } from "@supabase/supabase-js";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { NextResponse } from "next/server";
import {
  CANONICAL_SITE_HOST,
  formatShortEnglishDate,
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

async function tryFetchUploadedPagePreview(
  supabaseUrl: string,
  publishDate: string,
  pageNumber: number
): Promise<{ buffer: ArrayBuffer; contentType: string } | null> {
  const publicUrl = getPublicPagePreviewUrl(
    supabaseUrl,
    publishDate,
    pageNumber
  );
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
    const buffer = await res.arrayBuffer();
    if (buffer.byteLength < 1024) return null;
    return { buffer, contentType };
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
        const directPreview = await tryFetchUploadedPagePreview(
          supabaseUrl,
          targetDate,
          pageNumber
        );
        if (directPreview) {
          return new NextResponse(directPreview.buffer, {
            status: 200,
            headers: {
              "Content-Type": directPreview.contentType,
              "Content-Length": String(directPreview.buffer.byteLength),
              "Cache-Control":
                "public, max-age=300, s-maxage=300, stale-while-revalidate=3600",
            },
          });
        }
      }

      const { data: briefRows } = await supabase
        .from("news_briefs")
        .select(NEWS_BRIEF_COLUMNS)
        .order("published_at", { ascending: false })
        .limit(4);
      briefs = (briefRows as NewsBriefRecord[] | null) ?? [];
    } catch {
      // Fall back cleanly to generated newspaper front-page card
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
      ? briefs.slice(1, 4).map((b) => b.title)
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
            border: "10px solid #e7e5e4",
            padding: "24px",
            fontFamily: canRenderDevanagari
              ? "NotoSansDevanagari, sans-serif"
              : "sans-serif",
          }}
        >
          <div
            style={{
              width: "100%",
              height: "10px",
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
              padding: "16px 20px 10px",
              borderBottom: "3px solid #1c1917",
            }}
          >
            {logoDataUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={logoDataUrl}
                alt="Dainik Shodhkarya"
                style={{
                  height: "148px",
                  width: "auto",
                  objectFit: "contain",
                }}
              />
            ) : (
              <div
                style={{
                  fontSize: "52px",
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
                marginTop: "12px",
                width: "100%",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                backgroundColor: "#1c1917",
                color: "#ffffff",
                padding: "10px 18px",
                fontSize: "20px",
                fontWeight: 700,
                borderRadius: "6px",
              }}
            >
              <span>{formattedDate}</span>
              <span>{`Page ${pageNumber}`}</span>
              <span>{CANONICAL_SITE_HOST}</span>
            </div>
          </div>

          <div
            style={{
              marginTop: "18px",
              display: "flex",
              flexDirection: "column",
              backgroundColor: "#7f1d1d",
              color: "#ffffff",
              padding: "20px 22px",
              borderRadius: "8px",
            }}
          >
            <div
              style={{
                fontSize: "16px",
                color: "#fde68a",
                fontWeight: 700,
                marginBottom: "6px",
                display: "flex",
              }}
            >
              {edition?.title || "Main Edition"}
            </div>
            <div
              style={{
                fontSize: "30px",
                fontWeight: 800,
                lineHeight: 1.3,
                display: "flex",
              }}
            >
              {fallbackLead}
            </div>
          </div>

          <div
            style={{
              marginTop: "18px",
              flex: 1,
              display: "flex",
              gap: "16px",
            }}
          >
            <div
              style={{
                flex: 2,
                display: "flex",
                flexDirection: "column",
                backgroundColor: "#ffffff",
                border: "2px solid #d6d3d1",
                borderRadius: "8px",
                padding: "18px",
                justifyContent: "space-between",
              }}
            >
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "12px",
                }}
              >
                <div
                  style={{
                    fontSize: "22px",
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
                        paddingTop: "10px",
                        borderTop: "1px solid #e7e5e4",
                        fontSize: "20px",
                        fontWeight: 600,
                        color: "#292524",
                        lineHeight: 1.35,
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
                      gap: "14px",
                      marginTop: "8px",
                    }}
                  >
                    <div
                      style={{
                        height: "24px",
                        width: "95%",
                        backgroundColor: "#e7e5e4",
                        borderRadius: "4px",
                      }}
                    />
                    <div
                      style={{
                        height: "24px",
                        width: "88%",
                        backgroundColor: "#e7e5e4",
                        borderRadius: "4px",
                      }}
                    />
                    <div
                      style={{
                        height: "24px",
                        width: "92%",
                        backgroundColor: "#f5f5f4",
                        borderRadius: "4px",
                      }}
                    />
                    <div
                      style={{
                        height: "150px",
                        width: "100%",
                        backgroundColor: "#f5f5f4",
                        border: "1px dashed #d6d3d1",
                        borderRadius: "6px",
                        marginTop: "8px",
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
                  paddingTop: "12px",
                  fontSize: "18px",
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
                gap: "14px",
              }}
            >
              <div
                style={{
                  flex: 1,
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "center",
                  alignItems: "center",
                  backgroundColor: "#fef2f2",
                  border: "2px solid #fecaca",
                  borderRadius: "8px",
                  padding: "16px",
                  textAlign: "center",
                }}
              >
                <div
                  style={{
                    fontSize: "18px",
                    fontWeight: 800,
                    color: "#991b1b",
                    display: "flex",
                  }}
                >
                  DIGITAL EDITION
                </div>
                <div
                  style={{
                    marginTop: "10px",
                    fontSize: "40px",
                    fontWeight: 800,
                    color: "#1c1917",
                    display: "flex",
                  }}
                >
                  {`P${pageNumber}`}
                </div>
                <div
                  style={{
                    marginTop: "8px",
                    fontSize: "18px",
                    fontWeight: 700,
                    color: "#44403c",
                    display: "flex",
                  }}
                >
                  {formattedDate}
                </div>
              </div>

              <div
                style={{
                  height: "140px",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "center",
                  alignItems: "center",
                  backgroundColor: "#1c1917",
                  color: "#ffffff",
                  borderRadius: "8px",
                  padding: "14px",
                  textAlign: "center",
                }}
              >
                <div
                  style={{ fontSize: "16px", color: "#d6d3d1", display: "flex" }}
                >
                  READ ONLINE AT
                </div>
                <div
                  style={{
                    marginTop: "6px",
                    fontSize: "18px",
                    fontWeight: 800,
                    color: "#fbbf24",
                    display: "flex",
                  }}
                >
                  {CANONICAL_SITE_HOST}
                </div>
              </div>
            </div>
          </div>
        </div>
      ),
      {
        width: 800,
        height: 1050,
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

  const toBufferedPngResponse = async (imgResp: ImageResponse) => {
    const pngBuffer = await imgResp.arrayBuffer();
    return new NextResponse(pngBuffer, {
      status: 200,
      headers: {
        "Content-Type": "image/png",
        "Content-Length": String(pngBuffer.byteLength),
        "Cache-Control":
          "public, max-age=300, s-maxage=300, stale-while-revalidate=3600",
      },
    });
  };

  try {
    return await toBufferedPngResponse(renderCard(true));
  } catch {
    return await toBufferedPngResponse(renderCard(false));
  }
}
