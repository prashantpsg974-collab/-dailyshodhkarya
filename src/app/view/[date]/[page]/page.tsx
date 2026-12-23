import type { Metadata } from "next";
import { ReaderClientShell } from "@/components/reader/ReaderClientShell";
import { buildEditionMetadata } from "@/lib/edition-metadata";

export const dynamic = "force-dynamic";
export const revalidate = 0;

interface ViewPageProps {
  params: Promise<{
    date: string;
    page: string;
  }>;
  searchParams: Promise<{
    edition?: string;
  }>;
}

export async function generateMetadata({
  params,
  searchParams,
}: ViewPageProps): Promise<Metadata> {
  const { date, page } = await params;
  const { edition } = await searchParams;
  const parsedPage = Number.parseInt(page, 10);
  return buildEditionMetadata({
    date,
    page: Number.isFinite(parsedPage) && parsedPage >= 1 ? parsedPage : 1,
    edition: edition || "main",
  });
}

export default async function ViewEditionPage({
  params,
  searchParams,
}: ViewPageProps) {
  const { date, page } = await params;
  const { edition } = await searchParams;
  const parsedPage = Number.parseInt(page, 10);
  const safePage =
    Number.isFinite(parsedPage) && parsedPage >= 1 ? parsedPage : 1;

  return (
    <ReaderClientShell
      initialDate={date}
      initialPage={safePage}
      initialEdition={edition || "main"}
    />
  );
}
