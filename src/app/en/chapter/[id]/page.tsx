import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ChapterPageView from "@/components/seo/ChapterPageView";
import { getAllChapters, getChapterById } from "@/lib/chapters";
import { absUrl } from "@/lib/site";

export function generateStaticParams() {
  return getAllChapters().map((ch) => ({ id: String(ch.athikaram_number) }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const ch = getChapterById(Number(id));
  if (!ch) return {};
  const kStart = ch.kurals[0].kural_number;
  const kEnd = ch.kurals[ch.kurals.length - 1].kural_number;
  const title = `${ch.athikaram_english} (${ch.athikaram_tamil}) | Kural ${kStart}–${kEnd}`;
  const description = `Read Thirukkural Chapter ${ch.athikaram_number}: ${ch.athikaram_english} (${ch.athikaram_tamil}), Kurals ${kStart}–${kEnd}, with English meaning and 3 Tamil Urai commentaries.`;

  return {
    title,
    description,
    alternates: {
      canonical: absUrl(`/en/chapter/${ch.athikaram_number}/`),
      languages: {
        en: absUrl(`/en/chapter/${ch.athikaram_number}/`),
        ta: absUrl(`/ta/chapter/${ch.athikaram_number}/`),
        "x-default": absUrl(`/en/chapter/${ch.athikaram_number}/`),
      },
      types: {
        "text/markdown": absUrl(`/md/chapter-${ch.athikaram_number}.md`),
      },
    },
    openGraph: {
      type: "article",
      url: absUrl(`/en/chapter/${ch.athikaram_number}/`),
      title,
      description,
      locale: "en_US",
      alternateLocale: ["ta_IN"],
      images: [{ url: absUrl("/og-image.svg"), width: 1200, height: 630, alt: title }],
    },
  };
}

export default async function EnglishChapterPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const ch = getChapterById(Number(id));
  if (!ch) notFound();
  return <ChapterPageView chapter={ch} lang="en" />;
}
