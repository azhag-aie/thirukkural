<p align="center">
  <img src="public/logo.svg" alt="Thirukkural 3D Universe Logo" width="110" height="110" />
</p>

# திருக்குறள் பிரபஞ்சம் (Thirukkural 3D Universe)

Interactive, statically exported Next.js 15 + Three.js web application visualizing all **133 Athikarams** and **1,330 Kurals** across four persistent 3D WebGL worlds with zero `<canvas>` remounts.

## Features
- **Four 3D Views:** Cosmic Universe (3 spiral/binary galaxies), 3D Life Helix (5 lifecycle stages), Kural Gravity Wells (interactive virtue detachment), and Ullurai Nature-to-Ethics Mirror (animated water + particle totems).
- **Interactive Discovery:** Live drifting node flight, drawer-safe framing, pulsing double orbital beacon, Star-to-Star Hop + breadcrumb trail, Mood Picker (`மனநிலை`), **10-Lantern Close-Up Orbit**, Compare All 3 Tamil commentaries (`மு.வ.`, `கலைஞர்`, `சாலமன் பாப்பையா`), Fuse.js fuzzy search, 4 themes, and Web Speech (`ta-IN`) recitation.

## Local Development

Requirements: Node.js `>= 20` (on Windows PowerShell, use `npm.cmd` / `npx.cmd`).

```bash
npm install --no-audit --no-fund
npm run dev
```

Typecheck and build the static export (`out/`):

```bash
npm run typecheck
npm run build
npx serve out
```

## Deploy to GitHub Pages

1. Create a repository on GitHub and push this project to `main`:
   ```bash
   git remote add origin https://github.com/<username>/<repo>.git
   git add .
   git commit -m "Initial commit: Thirukkural 3D Universe"
   git push -u origin main
   ```
2. In GitHub: **Settings → Pages → Build and deployment → Source → GitHub Actions**.
3. The workflow [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) automatically sets `NEXT_PUBLIC_BASE_PATH`, runs `typecheck` and `build`, preserves `_next/` via `.nojekyll`, and publishes `out/`.

To test a subpath build locally:
```powershell
$env:NEXT_PUBLIC_BASE_PATH="/thirukkural"
npm.cmd run build
Remove-Item Env:NEXT_PUBLIC_BASE_PATH
```

## Project Documentation
- Agent context entrypoint: [`AGENTS.md`](AGENTS.md)
- Deep context modules: [`docs/ai/`](docs/ai/)
