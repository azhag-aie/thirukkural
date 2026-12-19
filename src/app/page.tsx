import Link from "next/link";
import UniverseClientLoader from "@/components/UniverseClientLoader";
import JsonLd from "@/components/seo/JsonLd";
import { displayPaal, getAllChapters } from "@/lib/chapters";
import {
  BOOK_ENTITY_ABOUT,
  COMMENTATOR_ENTITIES,
  FAQS,
  LAST_MOD,
  SITE_NAME_EN,
  SITE_NAME_TA,
  WIKIDATA,
  absUrl,
} from "@/lib/site";

export default function HomePage() {
  const chapters = getAllChapters();

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: `${SITE_NAME_TA} — ${SITE_NAME_EN}`,
      url: absUrl("/"),
      inLanguage: ["en", "ta"],
      potentialAction: {
        "@type": "SearchAction",
        target: `${absUrl("/")}?chapter={search_term_string}`,
        "query-input": "required name=search_term_string",
      },
    },
    {
      "@context": "https://schema.org",
      "@type": "Book",
      name: "Tirukkural",
      alternateName: ["திருக்குறள்", "Thirukkural"],
      url: absUrl("/"),
      sameAs: WIKIDATA.tirukkural,
      inLanguage: ["ta", "en"],
      dateModified: LAST_MOD,
      author: {
        "@type": "Person",
        name: "Thiruvalluvar",
        alternateName: ["திருவள்ளுவர்"],
        sameAs: WIKIDATA.thiruvalluvar,
      },
      contributor: COMMENTATOR_ENTITIES,
      about: BOOK_ENTITY_ABOUT,
      numberOfPages: 133,
      description:
        "Complete classical Tamil ethical work of 133 Athikarams and 1,330 Kurals with Mu. Varadarajan, M. Karunanidhi, and Solomon Pappaiah commentaries.",
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: FAQS.map((f) => ({
        "@type": "Question",
        name: f.q,
        acceptedAnswer: {
          "@type": "Answer",
          text: f.a,
        },
      })),
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: SITE_NAME_EN,
          item: absUrl("/"),
        },
      ],
    },
  ];

  return (
    <>
      <JsonLd data={jsonLd} />
      <UniverseClientLoader />

      {/* Zero-JS semantic content for AI crawlers (OAI-SearchBot, PerplexityBot, ClaudeBot) & non-JS agents */}
      <noscript>
        <div
          style={{
            padding: "2rem",
            maxWidth: "960px",
            margin: "0 auto",
            background: "#050711",
            color: "#f1f5f9",
            fontFamily: "system-ui, sans-serif",
            lineHeight: 1.6,
          }}
        >
          <h1>திருக்குறள் பிரபஞ்சம் — Thirukkural 3D Universe</h1>
          <p>
            <strong>TL;DR:</strong> Complete bilingual index of all{" "}
            <strong>133 Athikarams (chapters)</strong> and{" "}
            <strong>1,330 Kurals (couplets)</strong> authored by{" "}
            <a href={WIKIDATA.thiruvalluvar} style={{ color: "#fbbf24" }}>
              Thiruvalluvar
            </a>{" "}
            with commentaries by Mu. Varadarajan, M. Karunanidhi, and Solomon Pappaiah,
            plus English translations and transliterations.
          </p>

          <dl>
            <dt>
              <strong>அறத்துப்பால் — Aram (Virtue)</strong>
            </dt>
            <dd>38 chapters (1–38): ethics, rain, compassion, veracity, and righteous living.</dd>
            <dt>
              <strong>பொருட்பால் — Porul (Wealth &amp; Polity)</strong>
            </dt>
            <dd>70 chapters (39–108): learning, statecraft, friendship, farming, medicine, and society.</dd>
            <dt>
              <strong>இன்பத்துப்பால் — Inbam (Love)</strong>
            </dt>
            <dd>25 chapters (109–133): courtship, devotion, separation, and reunion.</dd>
          </dl>

          <h2>Frequently Asked Questions</h2>
          {FAQS.map((f) => (
            <section key={f.q}>
              <h3>{f.q}</h3>
              <p>{f.a}</p>
            </section>
          ))}

          <h2>All 133 Athikarams (Static Bilingual Index)</h2>
          <p>
            Machine-readable Markdown index: <a href={absUrl("/md/index.md")} style={{ color: "#38bdf8" }}>index.md</a>{" "}
            · <a href={absUrl("/llms.txt")} style={{ color: "#38bdf8" }}>llms.txt</a>
          </p>
          <ul>
            {chapters.map((ch) => {
              const p = displayPaal(ch.paal);
              return (
                <li key={ch.athikaram_number}>
                  #{ch.athikaram_number} —{" "}
                  <Link href={`/en/chapter/${ch.athikaram_number}/`} style={{ color: "#fbbf24" }}>
                    {ch.athikaram_english}
                  </Link>{" "}
                  /{" "}
                  <Link href={`/ta/chapter/${ch.athikaram_number}/`} style={{ color: "#34d399" }}>
                    {ch.athikaram_tamil}
                  </Link>{" "}
                  ({p.en})
                </li>
              );
            })}
          </ul>
        </div>
      </noscript>
    </>
  );
}
