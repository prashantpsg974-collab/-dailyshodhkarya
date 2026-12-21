export interface CropRegionPct {
  xPct: number;
  yPct: number;
  wPct: number;
  hPct: number;
}

interface CropCanvasOptions extends CropRegionPct {
  canvas: HTMLCanvasElement;
  brandingText?: string;
}

/**
 * Crops a percentage-based region directly from a rendered PDF <canvas>
 * onto an offscreen canvas (with an optional branding footer strip) and returns a PNG data URL.
 */
export function cropPdfCanvasToPng({
  canvas,
  xPct,
  yPct,
  wPct,
  hPct,
  brandingText,
}: CropCanvasOptions): string | null {
  if (!canvas || canvas.width <= 0 || canvas.height <= 0) {
    return null;
  }

  const clampedX = Math.max(0, Math.min(100, xPct));
  const clampedY = Math.max(0, Math.min(100, yPct));
  const clampedW = Math.max(0.5, Math.min(100 - clampedX, wPct));
  const clampedH = Math.max(0.5, Math.min(100 - clampedY, hPct));

  const sx = Math.round((clampedX / 100) * canvas.width);
  const sy = Math.round((clampedY / 100) * canvas.height);
  const sw = Math.max(1, Math.min(canvas.width - sx, Math.round((clampedW / 100) * canvas.width)));
  const sh = Math.max(1, Math.min(canvas.height - sy, Math.round((clampedH / 100) * canvas.height)));

  const footerHeight = brandingText
    ? Math.max(34, Math.min(54, Math.round(sh * 0.08)))
    : 0;

  const offscreen = document.createElement("canvas");
  offscreen.width = sw;
  offscreen.height = sh + footerHeight;

  const ctx = offscreen.getContext("2d");
  if (!ctx) return null;

  // Clean newsprint/white background
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, offscreen.width, offscreen.height);

  // Draw cropped region from PDF canvas
  ctx.drawImage(canvas, sx, sy, sw, sh, 0, 0, sw, sh);

  if (brandingText && footerHeight > 0) {
    ctx.fillStyle = "#f5f5f4";
    ctx.fillRect(0, sh, sw, footerHeight);

    ctx.strokeStyle = "#d6d3d1";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, sh);
    ctx.lineTo(sw, sh);
    ctx.stroke();

    const fontSize = Math.max(12, Math.min(18, Math.round(footerHeight * 0.42)));
    ctx.fillStyle = "#991b1b";
    ctx.font = `bold ${fontSize}px "Noto Sans Devanagari", "Mangal", Arial, sans-serif`;
    ctx.textBaseline = "middle";
    ctx.textAlign = "center";
    ctx.fillText(brandingText, sw / 2, sh + footerHeight / 2, Math.max(40, sw - 20));
  }

  return offscreen.toDataURL("image/png");
}
