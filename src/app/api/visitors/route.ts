import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { getSupabaseEnv, isSupabaseConfigured } from "@/lib/supabase/config";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
};

interface VisitorCountsRow {
  total_count: number | string | null;
  today_count: number | string | null;
}

async function callVisitorCountsRpc(
  rpcName: "get_visitor_counts" | "increment_visitor_counts"
) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { total: null, today: null },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  }

  try {
    const { url, anonKey } = getSupabaseEnv();
    const supabase = createClient(url, anonKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });

    const { data, error } = await supabase.rpc(rpcName);
    if (error) {
      return NextResponse.json(
        { total: null, today: null, error: error.message },
        { status: 500, headers: NO_STORE_HEADERS }
      );
    }

    const row = (Array.isArray(data) ? data[0] : data) as
      | VisitorCountsRow
      | undefined;
    const rawTotal = Number(row?.total_count ?? 0);
    const rawToday = Number(row?.today_count ?? 0);

    return NextResponse.json(
      {
        total: Number.isFinite(rawTotal) ? rawTotal : 0,
        today: Number.isFinite(rawToday) ? rawToday : 0,
      },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  } catch {
    return NextResponse.json(
      { total: null, today: null },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function GET() {
  return callVisitorCountsRpc("get_visitor_counts");
}

export async function POST() {
  return callVisitorCountsRpc("increment_visitor_counts");
}
