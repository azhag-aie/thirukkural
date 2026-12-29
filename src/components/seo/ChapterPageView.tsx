import Link from "next/link";
import JsonLd from "@/components/seo/JsonLd";
import { displayPaal, type RawChapter } from "@/lib/chapters";
import { encodeJourney, pickStarterJourney } from "@/lib/journey";
import {
  BOOK_ENTITY_ABOUT,
  COMMENTATOR_ENTITIES,
  LAST_MOD,
  SITE_NAME_EN,
  SITE_NAME_TA,
  WIKIDATA,
  absUrl,
} from "@/lib/site";

interface ChapterPageViewProps {
  chapter: RawChapter;
  lang: "en" | "ta";
}

export default function ChapterPageView({ chapter, lang }: ChapterPageViewProps) {
  const id = chapter.athikaram_number;
  const paal = displayPaal(chapter.paal);
  const isTa = lang === "ta";
  const selfPath = `/${lang}/chapter/${id}/`;
  const altLang = isTa ? "en" : "ta";
  const altPath = `/${altLang}/chapter/${id}/`;
  const mdPath = `/md/chapter-${id}.md`;
  const kStart = chapter.kurals[0].kural_number;
  const kEnd = chapter.kurals[chapter.kurals.length - 1].kural_number;
  const starter = pickStarterJourney(id);
  const starterQuery = encodeJourney({ stops: starter.stops, mode: starter.mode });

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "Chapter",
      name: isTa
        ? `${chapter.athikaram_tamil} (${chapter.athikaram_english})`
        : `${chapter.athikaram_english} (${chapter.athikaram_tamil})`,
      position: id,
      inLanguage: lang,
      dateModified: LAST_MOD,
      url: absUrl(selfPath),
      isPartOf: {
        "@type": "Book",
        name: "Tirukkural",
        sameAs: WIKIDATA.tirukkural,
      },
      author: {
        "@type": "Person",
        name: "Thiruvalluvar",
        sameAs: WIKIDATA.thiruvalluvar,
      },
      contributor: COMMENTATOR_ENTITIES,
      about: BOOK_ENTITY_ABOUT,
      description: `Chapter ${id} of Thirukkural containing Kurals ${kStart} to ${kEnd} with Tamil commentaries and English translations.`,
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: SITE_NAME_EN, item: absUrl("/") },
        {
          "@type": "ListItem",
          position: 2,
          name: isTa ? paal.ta : paal.en,
          item: absUrl(`/${lang}/chapter/${id}/`),
        },
        {
          "@type": "ListItem",
          position: 3,
          name: isTa ? chapter.athikaram_tamil : chapter.athikaram_english,
          item: absUrl(selfPath),
        },
      ],
    },
  ];

  return (
    <div className="h-dvh overflow-y-auto select-text" style={{ background: "var(--bg)", color: "var(--fg)" }}>
      <JsonLd data={jsonLd} />

      <header className="border-b border-[var(--glass-border)] px-4 py-4 sm:px-6">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3">
          <Link href="/" className="font-tamil text-sm font-bold hover:underline">
            ← {isTa ? SITE_NAME_TA : SITE_NAME_EN}
          </Link>
          <nav className="flex flex-wrap items-center gap-2 text-xs" aria-label="Chapter utilities">
            <Link
              href={`/?chapter=${id}`}
              className="rounded-xl px-3 py-1.5 font-semibold"
              style={{ background: "var(--accent)", color: "var(--on-accent)" }}
            >
              {isTa ? "3D பிரபஞ்சத்தில் காண்க" : "Explore in 3D"}
            </Link>
            <Link
              href={`/?${starterQuery}`}
              className="rounded-xl border border-[var(--glass-border)] px-3 py-1.5 hover:bg-[var(--surface-hover)]"
            >
              {isTa ? "பயணம் காண்க" : `Journey: ${starter.english}`}
            </Link>
            <Link
              href={altPath}
              hrefLang={altLang}
              className="rounded-xl border border-[var(--glass-border)] px-3 py-1.5 hover:bg-[var(--surface-hover)]"
            >
              {isTa ? "English View" : "தமிழ் வடிவம்"}
            </Link>
            <a
              href={absUrl(mdPath)}
              type="text/markdown"
              className="rounded-xl border border-[var(--glass-border)] px-3 py-1.5 hover:bg-[var(--surface-hover)]"
            >
              Markdown
            </a>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <div className="mb-6 space-y-2 border-b border-[var(--glass-border)] pb-6">
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium opacity-80">
            <span
              className="rounded-full px-2.5 py-0.5 font-semibold text-[#050711]"
              style={{ backgroundColor: paal.color }}
            >
              {paal.ta} · {paal.en}
            </span>
            <span className="font-tamil">{chapter.iyal}</span>
            <span>
              {isTa ? `அதிகாரம் #${id}` : `Chapter #${id}`} · Kurals {kStart}–{kEnd}
            </span>
          </div>

          <h1 className="font-tamil text-2xl font-bold sm:text-3xl">
            {isTa ? chapter.athikaram_tamil : chapter.athikaram_english}
          </h1>
          <p className="text-base opacity-80">
            {isTa ? chapter.athikaram_english : chapter.athikaram_tamil}
          </p>

          <p className="rounded-2xl bg-[var(--surface-inner)] p-3 text-sm opacity-90">
            <strong>TL;DR:</strong>{" "}
            {isTa
              ? `திருக்குறள் அதிகாரம் #${id} (${chapter.athikaram_tamil}) — குறள் ${kStart} முதல் ${kEnd} வரை, மு.வ., கலைஞர், சாலமன் பாப்பையா உரைகளுடன்.`
              : `Thirukkural Chapter #${id} (${chapter.athikaram_english} / ${chapter.athikaram_tamil}) covers Kurals ${kStart}–${kEnd} with English translations and three classical Tamil commentaries.`}
          </p>
        </div>

        <section className="space-y-4" aria-label="Kurals in this chapter">
          {chapter.kurals.map((k) => (
            <article
              key={k.kural_number}
              id={`kural-${k.kural_number}`}
              className="rounded-2xl border border-[var(--glass-border)] bg-[var(--surface-inner)] p-4 sm:p-5"
            >
              <h2 className="mb-2 text-xs font-semibold opacity-70">
                {isTa ? `குறள் #${k.kural_number}` : `Kural #${k.kural_number}`}
              </h2>

              <div className="font-tamil space-y-1 text-lg font-semibold leading-relaxed">
                <p className="flex flex-wrap gap-x-2">
                  {k.line1.split(/\s+/).map((w, i) => (
                    <span key={i}>{w}</span>
                  ))}
                </p>
                <p className="flex flex-wrap gap-x-2">
                  {k.line2.split(/\s+/).map((w, i) => (
                    <span key={i}>{w}</span>
                  ))}
                </p>
              </div>

              <p className="mt-2 text-xs italic opacity-65">{k.transliteration}</p>

              <p className="mt-3 text-sm font-medium leading-relaxed">
                {k.english_translation}
              </p>
              <p className="mt-1 text-xs leading-relaxed opacity-80">
                {k.english_explanation}
              </p>

              <dl className="mt-3 space-y-2 border-t border-[var(--glass-border)] pt-3 text-xs">
                <div>
                  <dt className="font-tamil font-semibold opacity-75">மு. வரதராசனார் (Mu.Va.)</dt>
                  <dd className="font-tamil mt-0.5 leading-relaxed">{k.urai.mu_varadarajanar}</dd>
                </div>
                <div>
                  <dt className="font-tamil font-semibold opacity-75">கலைஞர் மு. கருணாநிதி (Kalaignar)</dt>
                  <dd className="font-tamil mt-0.5 leading-relaxed">{k.urai.kalaignar}</dd>
                </div>
                <div>
                  <dt className="font-tamil font-semibold opacity-75">சாலமன் பாப்பையா (Solomon Pappaiah)</dt>
                  <dd className="font-tamil mt-0.5 leading-relaxed">{k.urai.solomon_pappaiah}</dd>
                </div>
              </dl>
            </article>
          ))}
        </section>

        <nav
          className="mt-8 flex items-center justify-between gap-3 border-t border-[var(--glass-border)] pt-5 text-sm"
          aria-label="Chapter pagination"
        >
          {id > 1 ? (
            <Link
              href={`/${lang}/chapter/${id - 1}/`}
              className="rounded-xl border border-[var(--glass-border)] px-4 py-2 hover:bg-[var(--surface-hover)]"
            >
              ← {isTa ? `அதிகாரம் #${id - 1}` : `Chapter #${id - 1}`}
            </Link>
          ) : (
            <span />
          )}
          {id < 133 ? (
            <Link
              href={`/${lang}/chapter/${id + 1}/`}
              className="rounded-xl border border-[var(--glass-border)] px-4 py-2 hover:bg-[var(--surface-hover)]"
            >
              {isTa ? `அதிகாரம் #${id + 1}` : `Chapter #${id + 1}`} →
            </Link>
          ) : (
            <span />
          )}
        </nav>
      </main>
    </div>
  );
}
