import { NEWSPAPER_INFO } from "@/lib/epaper-data";

export interface CropRegionPct {
  xPct: number;
  yPct: number;
  wPct: number;
  hPct: number;
}

interface CropCanvasOptions extends CropRegionPct {
  canvas: HTMLCanvasElement;
  displayWidth?: number;
  displayHeight?: number;
  dateStr?: string;
  pageNumber?: number;
  logoUrl?: string;
  websiteUrl?: string;
  mastheadText?: string;
}

function formatClipDate(dateStr?: string): string {
  if (!dateStr) return "";
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) return dateStr;
  const parsed = new Date(`${match[1]}-${match[2]}-${match[3]}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(parsed);
}

async function waitForFontsSafe(): Promise<void> {
  if (typeof document === "undefined" || !("fonts" in document)) {
    return;
  }
  try {
    await Promise.race([
      document.fonts.ready,
      new Promise<void>((resolve) => window.setTimeout(resolve, 1200)),
    ]);
  } catch {
    // Proceed cleanly if font readiness check throws
  }
}

function loadLogoImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (typeof window === "undefined" || !src) {
      resolve(null);
      return;
    }

    const img = new Image();
    img.crossOrigin = "anonymous";

    let settled = false;
    const finish = (result: HTMLImageElement | null) => {
      if (settled) return;
      settled = true;
      resolve(result);
    };

    const timer = window.setTimeout(() => finish(null), 2500);

    img.onload = async () => {
      window.clearTimeout(timer);
      try {
        if (typeof img.decode === "function") {
          await img.decode();
        }
      } catch {
        // Ignore decode warning if image already loaded
      }
      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
        finish(img);
      } else {
        finish(null);
      }
    };

    img.onerror = () => {
      window.clearTimeout(timer);
      finish(null);
    };

    img.src = src;
  });
}

/**
 * Crops a percentage-based region directly from a rendered PDF <canvas>
 * onto an offscreen canvas with a clean white branded newspaper header
 * above the clipped news (centered logo/masthead, formatted date + page number,
 * and website link), and returns a PNG data URL.
 */
export async function cropPdfCanvasToPng({
  canvas,
  xPct,
  yPct,
  wPct,
  hPct,
  displayWidth,
  displayHeight,
  dateStr,
  pageNumber,
  logoUrl = NEWSPAPER_INFO.logoUrl,
  websiteUrl = "www.dailyshodhkarya.com",
  mastheadText = NEWSPAPER_INFO.name,
}: CropCanvasOptions): Promise<string | null> {
  if (!canvas || canvas.width <= 0 || canvas.height <= 0) {
    return null;
  }

  const clampedX = Math.max(0, Math.min(100, xPct));
  const clampedY = Math.max(0, Math.min(100, yPct));
  const clampedW = Math.max(0.5, Math.min(100 - clampedX, wPct));
  const clampedH = Math.max(0.5, Math.min(100 - clampedY, hPct));

  // Scale CSS display coordinates to high-DPI backing canvas pixels via canvas/rect ratio
  const hasDisplayRect = Boolean(
    displayWidth && displayWidth > 0 && displayHeight && displayHeight > 0
  );
  const scaleX = hasDisplayRect ? canvas.width / displayWidth! : 1;
  const scaleY = hasDisplayRect ? canvas.height / displayHeight! : 1;

  const sx = hasDisplayRect
    ? Math.max(0, Math.round((clampedX / 100) * displayWidth! * scaleX))
    : Math.round((clampedX / 100) * canvas.width);
  const sy = hasDisplayRect
    ? Math.max(0, Math.round((clampedY / 100) * displayHeight! * scaleY))
    : Math.round((clampedY / 100) * canvas.height);
  const rawSw = hasDisplayRect
    ? Math.round((clampedW / 100) * displayWidth! * scaleX)
    : Math.round((clampedW / 100) * canvas.width);
  const rawSh = hasDisplayRect
    ? Math.round((clampedH / 100) * displayHeight! * scaleY)
    : Math.round((clampedH / 100) * canvas.height);

  const sw = Math.max(1, Math.min(canvas.width - sx, rawSw));
  const sh = Math.max(1, Math.min(canvas.height - sy, rawSh));

  // Wait for fonts & logo image before composing canvas output
  const [, logoImg] = await Promise.all([
    waitForFontsSafe(),
    loadLogoImage(logoUrl),
  ]);

  // Ensure minimum readable card width while scaling top header cleanly for high-DPI crops
  const outWidth = Math.max(sw, 360);
  const scale = Math.max(0.85, Math.min(3.5, outWidth / 560));

  const padX = Math.round(20 * scale);
  const maxContentW = Math.max(120, outWidth - padX * 2);
  const centerX = outWidth / 2;

  const topPad = Math.round(10 * scale);
  const logoBandHeight = Math.round(54 * scale);
  const logoCenterY = topPad + logoBandHeight / 2;
  const logoBottomY = topPad + logoBandHeight;

  const formattedDate = formatClipDate(dateStr);
  const metaParts: string[] = [];
  if (formattedDate) metaParts.push(formattedDate);
  if (pageNumber && pageNumber >= 1) metaParts.push(`Page ${pageNumber}`);
  const metaLine = metaParts.join(" - ");

  const metaFontSize = Math.max(12, Math.min(44, Math.round(14 * scale)));
  const siteFontSize = Math.max(12, Math.min(42, Math.round(13.5 * scale)));
  const metaGap = Math.round(11 * scale);
  const lineGap = Math.round(17 * scale);
  const bottomPad = Math.round(14 * scale);

  const metaY = logoBottomY + metaGap;
  const siteY = (metaLine ? metaY + lineGap : logoBottomY + metaGap);
  const headerHeight = siteY + bottomPad;

  const offscreen = document.createElement("canvas");
  offscreen.width = outWidth;
  offscreen.height = headerHeight + sh;

  const ctx = offscreen.getContext("2d");
  if (!ctx) return null;

  // Crisp white background across entire clip image
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, offscreen.width, offscreen.height);

  // White branded header area above clipped news
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, outWidth, headerHeight);

  // 1. Centered Logo / Masthead at top
  if (logoImg) {
    const aspect = logoImg.naturalWidth / Math.max(1, logoImg.naturalHeight);
    let drawH = logoBandHeight;
    let drawW = drawH * aspect;
    if (drawW > maxContentW) {
      drawW = maxContentW;
      drawH = drawW / Math.max(0.1, aspect);
    }
    const drawX = centerX - drawW / 2;
    const drawY = logoCenterY - drawH / 2;
    ctx.drawImage(logoImg, drawX, drawY, drawW, drawH);
  } else {
    const mastheadSize = Math.max(18, Math.min(72, Math.round(22 * scale)));
    ctx.fillStyle = "#b91c1c";
    ctx.font = `800 ${mastheadSize}px "Noto Sans Devanagari", "Noto Serif Devanagari", "Mangal", Arial, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(mastheadText, centerX, logoCenterY, maxContentW);
  }

  // 2. Date & Page Number centered tightly below logo
  if (metaLine) {
    ctx.fillStyle = "#44403c";
    ctx.font = `600 ${metaFontSize}px "Noto Sans Devanagari", Arial, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(metaLine, centerX, metaY, maxContentW);
  }

  // 3. Website Link centered tightly below date & page
  ctx.fillStyle = "#1c1917";
  ctx.font = `700 ${siteFontSize}px Arial, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(websiteUrl, centerX, siteY, maxContentW);

  // Thin divider line between top branding header and clipped news
  ctx.strokeStyle = "#d6d3d1";
  ctx.lineWidth = Math.max(1, Math.round(scale));
  ctx.beginPath();
  ctx.moveTo(0, headerHeight - 0.5);
  ctx.lineTo(outWidth, headerHeight - 0.5);
  ctx.stroke();

  // Draw cropped article image right below the header (centered if padded to minimum width)
  const cropX = Math.round((outWidth - sw) / 2);
  ctx.drawImage(canvas, sx, sy, sw, sh, cropX, headerHeight, sw, sh);

  return offscreen.toDataURL("image/png");
}
