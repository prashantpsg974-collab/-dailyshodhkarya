import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";
export const revalidate = 0;

interface ParsedFeedItem {
  title: string;
  source_url: string;
  summary: string | null;
  source_name: string;
  published_at: string;
}

function decodeXmlEntities(input: string): string {
  return input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (_, num) => {
      const code = Number(num);
      return Number.isFinite(code) ? String.fromCharCode(code) : "";
    });
}

function stripHtmlTags(input: string): string {
  return decodeXmlEntities(input)
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function extractTagValue(block: string, tagName: string): string {
  const regex = new RegExp(
    `<${tagName}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tagName}>`,
    "i"
  );
  const match = block.match(regex);
  return match?.[1] ? match[1].trim() : "";
}

function parseRssItems(xml: string, fallbackSourceName: string): ParsedFeedItem[] {
  const channelTitleRaw = extractTagValue(xml, "title");
  const channelSourceName =
    stripHtmlTags(channelTitleRaw).slice(0, 80) || fallbackSourceName;

  const items: ParsedFeedItem[] = [];
  const itemMatches = xml.match(/<item\b[\s\S]*?<\/item>/gi) ?? [];

  for (const itemXml of itemMatches) {
    const rawTitle = extractTagValue(itemXml, "title");
    const rawLink = extractTagValue(itemXml, "link");
    const rawDesc = extractTagValue(itemXml, "description");
    const rawPubDate =
      extractTagValue(itemXml, "pubDate") ||
      extractTagValue(itemXml, "dc:date");

    const title = stripHtmlTags(rawTitle);
    const link = decodeXmlEntities(rawLink).trim();
    if (!title || !link || !/^https?:\/\//i.test(link)) {
      continue;
    }

    const cleanDesc = stripHtmlTags(rawDesc);
    const summary = cleanDesc ? cleanDesc.slice(0, 320) : null;

    const parsedDate = rawPubDate ? new Date(rawPubDate) : null;
    const published_at =
      parsedDate && !Number.isNaN(parsedDate.getTime())
        ? parsedDate.toISOString()
        : new Date().toISOString();

    items.push({
      title: title.slice(0, 240),
      source_url: link,
      summary,
      source_name: channelSourceName,
      published_at,
    });
  }

  return items;
}

export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");

  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabaseUrl =
    process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    return NextResponse.json(
      {
        inserted: 0,
        skipped: 0,
        errors: [
          "Missing NEXT_PUBLIC_SUPABASE_URL/SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY",
        ],
      },
      { status: 500 }
    );
  }

  const feedUrls = (process.env.RSS_FEED_URLS ?? "")
    .split(",")
    .map((u) => u.trim())
    .filter((u) => /^https?:\/\//i.test(u));

  if (feedUrls.length === 0) {
    return NextResponse.json(
      {
        inserted: 0,
        skipped: 0,
        errors: ["RSS_FEED_URLS environment variable is empty or not configured"],
      },
      { status: 200 }
    );
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  let inserted = 0;
  let skipped = 0;
  const errors: string[] = [];

  for (const feedUrl of feedUrls) {
    try {
      const response = await fetch(feedUrl, {
        cache: "no-store",
        headers: {
          Accept: "application/rss+xml, application/xml, text/xml, */*",
          "User-Agent": "DainikShodhkaryaRSSBot/1.0",
        },
        signal: AbortSignal.timeout(10000),
      });

      if (!response.ok) {
        errors.push(`Feed ${feedUrl} returned HTTP ${response.status}`);
        continue;
      }

      const xml = await response.text();
      let hostLabel = "बातमी स्रोत";
      try {
        hostLabel = new URL(feedUrl).hostname;
      } catch {
        // ignore URL parse error
      }

      const parsedItems = parseRssItems(xml, hostLabel).slice(0, 15);
      if (parsedItems.length === 0) {
        continue;
      }

      // Deduplicate within the same batch by source_url
      const uniqueMap = new Map<string, ParsedFeedItem>();
      for (const item of parsedItems) {
        if (!uniqueMap.has(item.source_url)) {
          uniqueMap.set(item.source_url, item);
        } else {
          skipped++;
        }
      }
      const batch = Array.from(uniqueMap.values());

      // Check existing URLs so response accurately counts newly inserted vs skipped
      const urls = batch.map((b) => b.source_url);
      const { data: existingRows, error: lookupErr } = await supabase
        .from("news_briefs")
        .select("source_url")
        .in("source_url", urls);

      if (lookupErr) {
        errors.push(`Lookup error for ${feedUrl}: ${lookupErr.message}`);
        continue;
      }

      const existingSet = new Set(
        ((existingRows as Array<{ source_url: string | null }> | null) ?? [])
          .map((r) => r.source_url)
          .filter(Boolean)
      );

      const newItems = batch.filter((b) => !existingSet.has(b.source_url));
      const skippedInBatch = batch.length - newItems.length;
      skipped += skippedInBatch;

      if (batch.length > 0) {
        const { error: upsertErr } = await supabase
          .from("news_briefs")
          .upsert(batch, { onConflict: "source_url" });

        if (upsertErr) {
          errors.push(`Upsert error for ${feedUrl}: ${upsertErr.message}`);
        } else {
          inserted += newItems.length;
        }
      }
    } catch (err) {
      errors.push(
        `Failed processing ${feedUrl}: ${
          err instanceof Error ? err.message : "Unknown error"
        }`
      );
    }
  }

  return NextResponse.json(
    { inserted, skipped, errors },
    {
      status: 200,
      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    }
  );
}
