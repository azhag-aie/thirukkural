<p align="center">
  <img src="public/logo.svg" alt="Thirukkural 3D Universe Logo" width="110" height="110" />
</p>

# திருக்குறள் பிரபஞ்சம் (Thirukkural 3D Universe)

Interactive, statically exported Next.js 15 + Three.js web application visualizing all **133 Athikarams** and **1,330 Kurals** across four persistent 3D WebGL worlds with zero `<canvas>` remounts.

## Features
- **Four 3D Views:** Cosmic Universe (3 spiral/binary galaxies with calm idle bridges and curved Paal-to-Paal focus arcs), 3D Life Helix (5 lifecycle stages), Kural Gravity Wells (interactive virtue detachment), and Ullurai Nature-to-Ethics Mirror (animated water + particle totems).
- **Interactive Discovery:** Clickable Athikaram hover preview card (`250ms` hover grace, anchored to the projected 3D node), up to 6 clickable connected-neighbor mini-pins, live drifting node flight, drawer-safe framing, slim dual orbital beacon, Star-to-Star Hop + breadcrumb trail, Mood Picker (`மனநிலை`), **10-Lantern Close-Up Orbit**, Compare All 3 Tamil commentaries (`மு.வ.`, `கலைஞர்`, `சாலமன் பாப்பையா`), Fuse.js fuzzy search, 4 themes, and Web Speech (`ta-IN`) recitation.
- **Bilingual SSG & SEO:** 266 pre-rendered chapter pages (`/en/chapter/{id}/`, `/ta/chapter/{id}/`), `/?chapter={id}` deep links, JSON-LD structured data, Markdown mirrors (`public/md/*.md`), `llms.txt` / `llms-full.txt`, `robots.txt`, and `sitemap.xml` (267 URLs).

## Keyboard Shortcuts
- `1`–`4`: Switch between Universe, Life Helix, Gravity Wells, and Ullurai Mirror
- `/`: Focus fuzzy search
- `Escape`: Dismiss in order — `TopBar` dropdown → hover preview card → `LanternOrbit` → `KuralDrawer` → active motif → active life stage

## Local Development

Requirements: Node.js `>= 20` (on Windows PowerShell, use `npm.cmd` / `npx.cmd`).

```bash
npm install --no-audit --no-fund
npm run dev
```

`predev` and `prebuild` automatically run `scripts/prepare-universe.mjs` and `scripts/prepare-seo.mjs` (generating gitignored data and SEO outputs under `public/`).

Typecheck and build the static export (`out/`):

```bash
npm run typecheck
npm run build
npx serve out
```

> Stop `npm run dev` before running `npm run build` because Next.js shares the `.next/` directory.

## Deploy to GitHub Pages

1. Push this repository to `main`.
2. In GitHub: **Settings → Pages → Build and deployment → Source → GitHub Actions**.
3. The workflow [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) is the **sole** Pages workflow. It sets `NEXT_PUBLIC_BASE_PATH` and `NEXT_PUBLIC_SITE_URL`, runs `typecheck` and `build` (including `postbuild` SEO validation), preserves `_next/` via `.nojekyll`, and publishes `out/`.

To test a subpath build locally:
```powershell
$env:NEXT_PUBLIC_BASE_PATH="/thirukkural"
$env:NEXT_PUBLIC_SITE_URL="https://azhag-aie.github.io"
npm.cmd run build
Remove-Item Env:NEXT_PUBLIC_BASE_PATH, Env:NEXT_PUBLIC_SITE_URL
```

## Troubleshooting
- **Broken logo or chapter fetch 404 on GitHub Pages:** Confirm only `.github/workflows/deploy.yml` exists (a template `nextjs.yml` omits `NEXT_PUBLIC_BASE_PATH`). `src/lib/paths.ts` also includes a client-side `/_next/` prefix fallback for safety.
- **No Tamil audio recitation:** Web Speech (`ta-IN`) requires an OS-installed Tamil voice; browsers without one show a graceful fallback notice.

## Project Documentation
- Agent context entrypoint: [`AGENTS.md`](AGENTS.md)
- Deep context modules: [`docs/ai/`](docs/ai/)
