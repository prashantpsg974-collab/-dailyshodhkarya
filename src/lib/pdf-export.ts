import type { EpaperPage } from "@/lib/epaper-data";

function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(",")[1] ?? "";
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function renderSvgUrlToJpeg(
  url: string,
  width = 1200,
  height = 1800
): Promise<Uint8Array> {
  const img = new Image();
  img.crossOrigin = "anonymous";
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error(`Failed to load ${url}`));
    img.src = url;
  });

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context unavailable");
  ctx.fillStyle = "#fbf8f3";
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  const jpegDataUrl = canvas.toDataURL("image/jpeg", 0.9);
  return dataUrlToUint8Array(jpegDataUrl);
}

/**
 * Generates a multi-page PDF containing all broadsheet JPEG snapshots
 * with zero external dependencies and triggers a browser download.
 */
export async function downloadEditionAsPdf(
  pages: EpaperPage[],
  fileName: string
): Promise<void> {
  const pageWidthPt = 595; // A4-ish proportional broadsheet width
  const pageHeightPt = 892; // 2:3 ratio matching 900x1350
  const imgW = 1200;
  const imgH = 1800;

  const jpegBuffers = await Promise.all(
    pages.map((p) => renderSvgUrlToJpeg(p.imageUrl, imgW, imgH))
  );

  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [0]; // 1-indexed object offsets
  let byteLength = 0;

  const pushBytes = (bytes: Uint8Array) => {
    chunks.push(bytes);
    byteLength += bytes.length;
  };
  const pushStr = (str: string) => pushBytes(encoder.encode(str));

  pushStr("%PDF-1.4\n%\xFF\xFF\xFF\xFF\n");

  const totalPages = jpegBuffers.length;
  // Object numbering:
  // 1: Catalog
  // 2: Pages
  // For each page i (0..N-1):
  //   pageObj = 3 + i*3
  //   contentObj = 4 + i*3
  //   imageObj = 5 + i*3
  const pageRefs = Array.from(
    { length: totalPages },
    (_, i) => `${3 + i * 3} 0 R`
  ).join(" ");

  const writeObjHeader = (id: number) => {
    offsets[id] = byteLength;
    pushStr(`${id} 0 obj\n`);
  };

  // Obj 1: Catalog
  writeObjHeader(1);
  pushStr("<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");

  // Obj 2: Pages
  writeObjHeader(2);
  pushStr(`<< /Type /Pages /Kids [${pageRefs}] /Count ${totalPages} >>\nendobj\n`);

  for (let i = 0; i < totalPages; i++) {
    const pageId = 3 + i * 3;
    const contentId = 4 + i * 3;
    const imageId = 5 + i * 3;
    const jpeg = jpegBuffers[i];

    // Page Object
    writeObjHeader(pageId);
    pushStr(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidthPt} ${pageHeightPt}] /Resources << /XObject << /Im0 ${imageId} 0 R >> >> /Contents ${contentId} 0 R >>\nendobj\n`
    );

    // Content Stream
    const stream = `q\n${pageWidthPt} 0 0 ${pageHeightPt} 0 0 cm\n/Im0 Do\nQ\n`;
    writeObjHeader(contentId);
    pushStr(`<< /Length ${stream.length} >>\nstream\n${stream}endstream\nendobj\n`);

    // Image XObject
    writeObjHeader(imageId);
    pushStr(
      `<< /Type /XObject /Subtype /Image /Width ${imgW} /Height ${imgH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`
    );
    pushBytes(jpeg);
    pushStr("\nendstream\nendobj\n");
  }

  const xrefOffset = byteLength;
  const totalObjs = 2 + totalPages * 3;
  pushStr(`xref\n0 ${totalObjs + 1}\n`);
  pushStr("0000000000 65535 f \n");
  for (let id = 1; id <= totalObjs; id++) {
    const off = String(offsets[id]).padStart(10, "0");
    pushStr(`${off} 00000 n \n`);
  }
  pushStr(
    `trailer\n<< /Size ${totalObjs + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`
  );

  const blob = new Blob(chunks as BlobPart[], { type: "application/pdf" });
  const blobUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = blobUrl;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(blobUrl), 2500);
}
