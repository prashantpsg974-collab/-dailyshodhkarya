export function getSupabaseEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
  return { url, anonKey };
}

export function isSupabaseConfigured(): boolean {
  const { url, anonKey } = getSupabaseEnv();
  return Boolean(url.startsWith("http") && anonKey.length > 10);
}

export interface EditionRecord {
  id: string;
  title: string;
  publish_date: string;
  file_url: string;
  summary: string | null;
  created_at?: string;
}

export const EDITIONS_PAGE_SIZE = 50;
export const EDITION_ADMIN_COLUMNS =
  "id, title, publish_date, file_url, summary, created_at" as const;
export const EDITION_READER_COLUMNS =
  "id, title, publish_date, file_url, summary" as const;

export const EPAPERS_BUCKET = "epapers";

/**
 * Extracts the storage object path inside the 'epapers' bucket from a public URL.
 * Example: .../storage/v1/object/public/epapers/editions/2026-12-18-main.pdf
 * returns "editions/2026-12-18-main.pdf"
 */
export function extractStoragePathFromUrl(fileUrl: string): string | null {
  const marker = `/storage/v1/object/public/${EPAPERS_BUCKET}/`;
  const idx = fileUrl.indexOf(marker);
  if (idx === -1) return null;
  const raw = fileUrl.slice(idx + marker.length).split("?")[0];
  return decodeURIComponent(raw);
}
