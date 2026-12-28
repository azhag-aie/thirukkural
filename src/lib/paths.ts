export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

let cachedRuntimeBasePath: string | null = null;

function resolveBasePath(): string {
  if (BASE_PATH) return BASE_PATH;
  if (typeof window === "undefined") return "";
  if (cachedRuntimeBasePath !== null) return cachedRuntimeBasePath;

  // Defensive fallback when served under a subpath (e.g. GitHub Pages /repo/)
  // without NEXT_PUBLIC_BASE_PATH baked into the bundle.
  const nextScript = document.querySelector<HTMLScriptElement>('script[src*="/_next/"]');
  if (nextScript) {
    try {
      const url = new URL(nextScript.src, window.location.origin);
      const idx = url.pathname.indexOf("/_next/");
      if (idx > 0) {
        cachedRuntimeBasePath = url.pathname.slice(0, idx);
        return cachedRuntimeBasePath;
      }
    } catch {
      // Ignore malformed script URLs and fall back to root
    }
  }

  cachedRuntimeBasePath = "";
  return cachedRuntimeBasePath;
}

export function dataUrl(path: string): string {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${resolveBasePath()}${normalized}`;
}
