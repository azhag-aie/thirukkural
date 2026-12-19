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
  const title = `${ch.athikaram_tamil} — ${ch.athikaram_english} | குறள் ${kStart}–${kEnd}`;
  const description = `திருக்குறள் அதிகாரம் ${ch.athikaram_number}: ${ch.athikaram_tamil} (${ch.athikaram_english}), குறள் ${kStart}–${kEnd}, மு.வ., கலைஞர், சாலமன் பாப்பையா உரைகள் மற்றும் ஆங்கில மொழிபெயர்ப்பு.`;

  return {
    title,
    description,
    alternates: {
      canonical: absUrl(`/ta/chapter/${ch.athikaram_number}/`),
      languages: {
        ta: absUrl(`/ta/chapter/${ch.athikaram_number}/`),
        en: absUrl(`/en/chapter/${ch.athikaram_number}/`),
        "x-default": absUrl(`/en/chapter/${ch.athikaram_number}/`),
      },
      types: {
        "text/markdown": absUrl(`/md/chapter-${ch.athikaram_number}.md`),
      },
    },
    openGraph: {
      type: "article",
      url: absUrl(`/ta/chapter/${ch.athikaram_number}/`),
      title,
      description,
      locale: "ta_IN",
      alternateLocale: ["en_US"],
      images: [{ url: absUrl("/og-image.svg"), width: 1200, height: 630, alt: title }],
    },
  };
}

export default async function TamilChapterPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const ch = getChapterById(Number(id));
  if (!ch) notFound();
  return <ChapterPageView chapter={ch} lang="ta" />;
}
