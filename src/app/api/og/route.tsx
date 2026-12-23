import { NextRequest } from "next/server";
import { buildOgImageResponse } from "@/lib/og-image";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const rawDate = searchParams.get("date");
  const rawPage = Number(searchParams.get("page") ?? "1");
  return buildOgImageResponse(rawDate, rawPage);
}

export async function HEAD(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const rawDate = searchParams.get("date");
  const rawPage = Number(searchParams.get("page") ?? "1");
  const res = await buildOgImageResponse(rawDate, rawPage);
  return new Response(null, {
    status: res.status,
    headers: res.headers,
  });
}
