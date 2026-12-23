import { NextRequest } from "next/server";
import { buildOgImageResponse } from "@/lib/og-image";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{
    date: string;
    page: string;
  }>;
}

export async function GET(_request: NextRequest, context: RouteContext) {
  const { date, page } = await context.params;
  const parsedPage = Number.parseInt(page, 10);
  return buildOgImageResponse(date, parsedPage);
}
