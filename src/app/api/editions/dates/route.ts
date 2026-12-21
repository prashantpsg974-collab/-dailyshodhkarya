import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ dates: [] }, { status: 200 });
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("editions")
      .select("publish_date")
      .order("publish_date", { ascending: false });

    if (error) {
      return NextResponse.json(
        { dates: [], error: error.message },
        { status: 500 }
      );
    }

    const dates = ((data as Array<{ publish_date: string }> | null) ?? []).map(
      (row) => row.publish_date
    );

    return NextResponse.json(
      { dates },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store, max-age=0",
        },
      }
    );
  } catch {
    return NextResponse.json({ dates: [] }, { status: 500 });
  }
}
