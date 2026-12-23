import type { Metadata } from "next";
import { ReaderClientShell } from "@/components/reader/ReaderClientShell";
import { buildEditionMetadata } from "@/lib/edition-metadata";

export const dynamic = "force-dynamic";
export const revalidate = 0;

interface ReaderPageProps {
  searchParams: Promise<{
    date?: string;
    edition?: string;
    page?: string;
  }>;
}

export async function generateMetadata({
  searchParams,
}: ReaderPageProps): Promise<Metadata> {
  const params = await searchParams;
  const rawPage = Number(params.page ?? "1");
  return buildEditionMetadata({
    date: params.date,
    page: Number.isFinite(rawPage) && rawPage >= 1 ? rawPage : 1,
    edition: params.edition || "main",
  });
}

export default function ReaderPage() {
  return <ReaderClientShell />;
}
