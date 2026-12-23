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
  thumbnail_url?: string | null;
  summary: string | null;
  created_at?: string;
}

export interface NewsBriefRecord {
  id: string;
  title: string;
  summary: string | null;
  source_name: string | null;
  source_url: string | null;
  published_at: string | null;
  created_at?: string;
}

export interface SiteAdRecord {
  id: string;
  slot: string;
  title: string | null;
  image_url: string;
  link_url: string | null;
  is_active: boolean;
  updated_at: string | null;
}

export interface EditionArticleRecord {
  id: string;
  edition_id: string;
  page_number: number;
  title: string | null;
  x_pct: number;
  y_pct: number;
  w_pct: number;
  h_pct: number;
  created_at?: string;
}

export const EDITIONS_PAGE_SIZE = 50;
export const EDITION_ADMIN_COLUMNS =
  "id, title, publish_date, file_url, thumbnail_url, summary, created_at" as const;
export const EDITION_READER_COLUMNS =
  "id, title, publish_date, file_url, thumbnail_url, summary" as const;
export const NEWS_BRIEF_COLUMNS =
  "id, title, summary, source_name, source_url, published_at, created_at" as const;
export const SITE_AD_COLUMNS =
  "id, slot, title, image_url, link_url, is_active, updated_at" as const;
export const EDITION_ARTICLE_COLUMNS =
  "id, edition_id, page_number, title, x_pct, y_pct, w_pct, h_pct, created_at" as const;

export const EPAPERS_BUCKET = "epapers";
export const ADS_BUCKET = "ads";
export const HOME_PREVIEW_AD_SLOT = "home_preview";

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
