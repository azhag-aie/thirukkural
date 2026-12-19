import fs from "node:fs";
import path from "node:path";

const OUT = path.join(process.cwd(), "out");
const failures = [];

function checkExists(rel) {
  const p = path.join(OUT, rel);
  if (!fs.existsSync(p)) failures.push(`Missing artifact: out/${rel}`);
  return p;
}

function main() {
  // 1. Core AI discovery & crawlability files
  for (const f of [
    "index.html",
    "robots.txt",
    "sitemap.xml",
    "llms.txt",
    "llms-full.txt",
    "og-image.svg",
    "logo.svg",
    "icon.svg",
    ".nojekyll",
    "md/index.md",
    "md/chapter-1.md",
    "md/chapter-133.md",
  ]) {
    checkExists(f);
  }

  // Verify sitemap XML & URL count
  const sitemapPath = path.join(OUT, "sitemap.xml");
  if (fs.existsSync(sitemapPath)) {
    const sm = fs.readFileSync(sitemapPath, "utf-8");
    const urlCount = (sm.match(/<url>/g) ?? []).length;
    if (urlCount !== 267) {
      failures.push(`Expected 267 URLs in sitemap.xml, found ${urlCount}`);
    }
    if (!sm.includes("xhtml:link")) {
      failures.push("sitemap.xml missing bilingual xhtml:link alternates");
    }
  }

  // 2. Validate sample + all generated bilingual HTML pages
  const htmlTargets = ["index.html"];
  for (let i = 1; i <= 133; i++) {
    htmlTargets.push(`en/chapter/${i}/index.html`);
    htmlTargets.push(`ta/chapter/${i}/index.html`);
  }

  const seenTitles = new Map();
  let jsonLdCount = 0;

  for (const rel of htmlTargets) {
    const full = path.join(OUT, rel);
    if (!fs.existsSync(full)) {
      failures.push(`Missing HTML route: out/${rel}`);
      continue;
    }
    const html = fs.readFileSync(full, "utf-8");

    // Title
    const titleMatch = html.match(/<title>([^<]+)<\/title>/);
    if (!titleMatch || !titleMatch[1].trim()) {
      failures.push(`Missing <title> in ${rel}`);
    } else {
      const t = titleMatch[1].trim();
      if (seenTitles.has(t)) {
        failures.push(`Duplicate <title> "${t}" in ${rel} and ${seenTitles.get(t)}`);
      } else {
        seenTitles.set(t, rel);
      }
    }

    // Meta description
    if (!/<meta[^>]+name="description"[^>]+content="[^"]{20,}"/.test(html)) {
      failures.push(`Missing/short meta description in ${rel}`);
    }

    // Canonical + hreflang + Markdown alternate
    if (!/<link[^>]+rel="canonical"/.test(html)) {
      failures.push(`Missing canonical link in ${rel}`);
    }
    if (!/hrefLang="en"|hreflang="en"/i.test(html) || !/hrefLang="ta"|hreflang="ta"/i.test(html)) {
      failures.push(`Missing hreflang en/ta in ${rel}`);
    }
    if (!/type="text\/markdown"/.test(html)) {
      failures.push(`Missing text/markdown alternate in ${rel}`);
    }

    // Parse every JSON-LD script block
    const ldMatches = [...html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)];
    if (ldMatches.length === 0) {
      failures.push(`Missing JSON-LD in ${rel}`);
    }
    for (const m of ldMatches) {
      try {
        JSON.parse(m[1]);
        jsonLdCount++;
      } catch (e) {
        failures.push(`Invalid JSON-LD in ${rel}: ${e.message}`);
      }
    }
  }

  // Verify all 133 markdown mirrors exist
  for (let i = 1; i <= 133; i++) {
    checkExists(`md/chapter-${i}.md`);
  }

  if (failures.length > 0) {
    console.error(`[validate-seo] FAILED (${failures.length} issues):`);
    for (const f of failures.slice(0, 20)) console.error(`  - ${f}`);
    process.exit(1);
  }

  console.log(
    `[validate-seo] PASS | pages=${htmlTargets.length} | uniqueTitles=${seenTitles.size} | jsonLdBlocks=${jsonLdCount} | mdMirrors=134 | sitemapUrls=267`
  );
}

main();
