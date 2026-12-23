import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { getSupabaseEnv, isSupabaseConfigured } from "@/lib/supabase/config";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
};

function createAnonStatClient() {
  const { url, anonKey } = getSupabaseEnv();
  return createClient(url, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ count: null }, { status: 200, headers: NO_STORE_HEADERS });
  }

  try {
    const supabase = createAnonStatClient();
    const { data, error } = await supabase
      .from("site_stats")
      .select("count")
      .eq("id", "total_visitors")
      .maybeSingle();

    if (error) {
      return NextResponse.json(
        { count: null, error: error.message },
        { status: 500, headers: NO_STORE_HEADERS }
      );
    }

    const rawCount = Number(data?.count ?? 0);
    return NextResponse.json(
      { count: Number.isFinite(rawCount) ? rawCount : 0 },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  } catch {
    return NextResponse.json(
      { count: null },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function POST() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ count: null }, { status: 200, headers: NO_STORE_HEADERS });
  }

  try {
    const supabase = createAnonStatClient();
    const { data, error } = await supabase.rpc("increment_visitor_count");

    if (error) {
      return NextResponse.json(
        { count: null, error: error.message },
        { status: 500, headers: NO_STORE_HEADERS }
      );
    }

    const rawCount = Number(data ?? 0);
    return NextResponse.json(
      { count: Number.isFinite(rawCount) ? rawCount : 0 },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  } catch {
    return NextResponse.json(
      { count: null },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
