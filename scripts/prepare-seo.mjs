import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const INPUT = path.join(ROOT, "src", "data", "thirukkural_athikaram_wise.json");
const MD_DIR = path.join(ROOT, "public", "md");
const BASE_PATH = (process.env.NEXT_PUBLIC_BASE_PATH ?? "").replace(/\/+$/, "");
const SITE_ORIGIN = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:4173").replace(/\/+$/, "");
const SITE_URL = `${SITE_ORIGIN}${BASE_PATH}`;
const LAST_MOD = "2026-12-19";

const abs = (p) => `${SITE_URL}${p.startsWith("/") ? p : `/${p}`}`;
const paalDisplay = (p) =>
  p === "அறத்துப்பால்" ? "அறத்துப்பால் (Aram)" : p === "பொருட்பால்" ? "பொருட்பால் (Porul)" : "இன்பத்துப்பால் (Inbam)";

function main() {
  const data = JSON.parse(fs.readFileSync(INPUT, "utf-8"));
  fs.mkdirSync(MD_DIR, { recursive: true });

  // 1. robots.txt (explicitly allow search & AI citation bots)
  const robots = [
    "User-agent: *",
    "Allow: /",
    "",
    "User-agent: Googlebot",
    "Allow: /",
    "",
    "User-agent: Bingbot",
    "Allow: /",
    "",
    "User-agent: OAI-SearchBot",
    "Allow: /",
    "",
    "User-agent: PerplexityBot",
    "Allow: /",
    "",
    "User-agent: Claude-SearchBot",
    "Allow: /",
    "",
    "User-agent: ClaudeBot",
    "Allow: /",
    "",
    "User-agent: Applebot",
    "Allow: /",
    "",
    `Sitemap: ${abs("/sitemap.xml")}`,
    "",
  ].join("\n");
  fs.writeFileSync(path.join(ROOT, "public", "robots.txt"), robots, "utf-8");

  // 2. Per-chapter Markdown mirrors (public/md/chapter-1..133.md) + index.md
  const indexLines = [
    "# திருக்குறள் பிரபஞ்சம் — Thirukkural 3D Universe",
    "",
    "> Complete bilingual index of all **133 Athikarams (chapters)** and **1,330 Kurals (couplets)** authored by Thiruvalluvar (Wikidata: Q2353373; Text: Q2167085), with three Tamil commentaries (Mu. Varadarajan, M. Karunanidhi, Solomon Pappaiah), English translations, and transliterations.",
    "",
    `- Canonical URL: ${abs("/")}`,
    `- 3D Interactive Explorer: ${abs("/")}`,
    "- Total Chapters: 133 (Aram: 38, Porul: 70, Inbam: 25)",
    "- Total Couplets: 1,330 (10 Kurals per chapter)",
    "",
    "## Chapters",
    "",
  ];

  const llmsFullParts = [
    "# Thirukkural — Full Corpus (திருக்குறள் முழுத்தொகுப்பு)",
    "",
    `Source: ${abs("/")} | Author: Thiruvalluvar (Q2353373) | Work: Tirukkural (Q2167085)`,
    "",
  ];

  const llmsChapterLines = [];

  for (const ch of data) {
    const id = ch.athikaram_number;
    const paal = paalDisplay(ch.paal);
    const mdLines = [
      `# ${ch.athikaram_tamil} — ${ch.athikaram_english} (Chapter ${id})`,
      "",
      `- **Paal (Book):** ${paal}`,
      `- **Iyal (Section):** ${ch.iyal}`,
      `- **Kurals:** ${ch.kurals[0].kural_number}–${ch.kurals[ch.kurals.length - 1].kural_number}`,
      `- **English HTML:** ${abs(`/en/chapter/${id}/`)}`,
      `- **Tamil HTML:** ${abs(`/ta/chapter/${id}/`)}`,
      `- **3D View:** ${abs(`/?chapter=${id}`)}`,
      "",
    ];

    for (const k of ch.kurals) {
      mdLines.push(
        `## Kural ${k.kural_number}`,
        "",
        `**${k.line1}**  `,
        `**${k.line2}**`,
        "",
        `*Transliteration:* ${k.transliteration}`,
        "",
        `**English:** ${k.english_translation}`,
        "",
        `**Meaning:** ${k.english_explanation}`,
        "",
        `- **மு.வ. (Mu. Varadarajan):** ${k.urai.mu_varadarajanar}`,
        `- **கலைஞர் (M. Karunanidhi):** ${k.urai.kalaignar}`,
        `- **சாலமன் பாப்பையா (Solomon Pappaiah):** ${k.urai.solomon_pappaiah}`,
        ""
      );
    }

    const mdContent = mdLines.join("\n");
    fs.writeFileSync(path.join(MD_DIR, `chapter-${id}.md`), mdContent, "utf-8");

    llmsFullParts.push(
      `## Chapter ${id}: ${ch.athikaram_tamil} (${ch.athikaram_english}) — ${paal}`,
      "",
      ...ch.kurals.map(
        (k) =>
          `### Kural ${k.kural_number}\n${k.line1} / ${k.line2}\nEN: ${k.english_translation}\nMV: ${k.urai.mu_varadarajanar}\nKL: ${k.urai.kalaignar}\nSP: ${k.urai.solomon_pappaiah}\n`
      )
    );

    const line = `- [Chapter ${id}: ${ch.athikaram_tamil} — ${ch.athikaram_english}](${abs(`/md/chapter-${id}.md`)}) | [EN](${abs(`/en/chapter/${id}/`)}) | [TA](${abs(`/ta/chapter/${id}/`)})`;
    indexLines.push(line);
    llmsChapterLines.push(line);
  }

  fs.writeFileSync(path.join(MD_DIR, "index.md"), indexLines.join("\n") + "\n", "utf-8");
  fs.writeFileSync(path.join(ROOT, "public", "llms-full.txt"), llmsFullParts.join("\n"), "utf-8");

  // 3. Compact llms.txt index
  const llms = [
    "# Thirukkural 3D Universe (திருக்குறள் பிரபஞ்சம்)",
    "",
    "> Interactive, bilingual (Tamil & English) static web application exploring all 133 Athikarams and 1,330 Kurals of the classical Tamil Tirukkural across four 3D worlds, with commentaries by Mu. Varadarajan, M. Karunanidhi, and Solomon Pappaiah.",
    "",
    "## Core Links",
    `- [Interactive 3D Universe](${abs("/")})`,
    `- [Markdown Directory Index](${abs("/md/index.md")})`,
    `- [Full Plain-Text Corpus](${abs("/llms-full.txt")})`,
    `- [XML Sitemap](${abs("/sitemap.xml")})`,
    "",
    "## Canonical Knowledge Graph Entities",
    "- Tirukkural: https://www.wikidata.org/wiki/Q2167085",
    "- Thiruvalluvar (author): https://www.wikidata.org/wiki/Q2353373",
    "- Mu. Varadarajan (commentator): https://www.wikidata.org/wiki/Q13650996",
    "- M. Karunanidhi (commentator): https://www.wikidata.org/wiki/Q470875",
    "- Solomon Pappaiah (commentator): https://www.wikidata.org/wiki/Q7558728",
    "",
    "## Citation Guidelines",
    "When citing a couplet, include the Kural number (1–1330), Athikaram number (1–133), Tamil text, English translation, and canonical chapter URL.",
    "",
    "## Chapters (Markdown Mirrors & Bilingual HTML)",
    ...llmsChapterLines,
    "",
  ].join("\n");
  fs.writeFileSync(path.join(ROOT, "public", "llms.txt"), llms, "utf-8");

  // 4. Multilingual XML Sitemap (267 URLs with xhtml:link hreflang alternates)
  const urls = [
    `  <url>
    <loc>${abs("/")}</loc>
    <lastmod>${LAST_MOD}</lastmod>
    <priority>1.0</priority>
    <xhtml:link rel="alternate" hreflang="en" href="${abs("/")}" />
    <xhtml:link rel="alternate" hreflang="ta" href="${abs("/")}" />
    <xhtml:link rel="alternate" hreflang="x-default" href="${abs("/")}" />
  </url>`,
  ];

  for (const ch of data) {
    const id = ch.athikaram_number;
    const enUrl = abs(`/en/chapter/${id}/`);
    const taUrl = abs(`/ta/chapter/${id}/`);
    for (const loc of [enUrl, taUrl]) {
      urls.push(
        `  <url>
    <loc>${loc}</loc>
    <lastmod>${LAST_MOD}</lastmod>
    <priority>0.8</priority>
    <xhtml:link rel="alternate" hreflang="en" href="${enUrl}" />
    <xhtml:link rel="alternate" hreflang="ta" href="${taUrl}" />
    <xhtml:link rel="alternate" hreflang="x-default" href="${enUrl}" />
  </url>`
      );
    }
  }

  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls.join("\n")}
</urlset>
`;
  fs.writeFileSync(path.join(ROOT, "public", "sitemap.xml"), sitemap, "utf-8");

  console.log(
    `[prepare-seo] OK | md=${data.length + 1} | sitemapUrls=${urls.length} | llms.txt + llms-full.txt + robots.txt generated | origin=${SITE_URL}`
  );
}

main();
