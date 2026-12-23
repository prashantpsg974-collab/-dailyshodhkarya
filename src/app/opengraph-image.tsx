import { buildOgImageResponse } from "@/lib/og-image";

export const runtime = "nodejs";
export const alt = "दैनिक शोध कार्य | Dainik Shodhkarya E-Paper";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default async function OpenGraphImage() {
  return buildOgImageResponse(null, 1);
}
