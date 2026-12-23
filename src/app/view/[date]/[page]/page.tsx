import type { Metadata } from "next";
import { ReaderClientShell } from "@/components/reader/ReaderClientShell";
import { buildEditionMetadata } from "@/lib/edition-metadata";

export const revalidate = 60;

export function generateStaticParams() {
  return [];
}

interface ViewPageProps {
  params: Promise<{
    date: string;
    page: string;
  }>;
}

export async function generateMetadata({
  params,
}: ViewPageProps): Promise<Metadata> {
  const { date, page } = await params;
  const parsedPage = Number.parseInt(page, 10);
  return buildEditionMetadata({
    date,
    page: Number.isFinite(parsedPage) && parsedPage >= 1 ? parsedPage : 1,
    edition: "main",
  });
}

export default async function ViewEditionPage({ params }: ViewPageProps) {
  const { date, page } = await params;
  const parsedPage = Number.parseInt(page, 10);
  const safePage =
    Number.isFinite(parsedPage) && parsedPage >= 1 ? parsedPage : 1;

  return (
    <ReaderClientShell
      initialDate={date}
      initialPage={safePage}
      initialEdition="main"
    />
  );
}
