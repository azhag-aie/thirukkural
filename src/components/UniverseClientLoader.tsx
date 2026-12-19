"use client";

import dynamic from "next/dynamic";
import { dataUrl } from "@/lib/paths";

function UniverseLoadingFallback() {
  return (
    <div
      className="flex h-dvh w-screen flex-col items-center justify-center gap-6 px-6 text-center"
      style={{ background: "var(--bg)", color: "var(--fg)" }}
      role="status"
      aria-live="polite"
    >
      <div className="relative flex h-24 w-24 items-center justify-center">
        <svg
          viewBox="0 0 96 96"
          className="absolute inset-0 h-full w-full"
          role="img"
          aria-labelledby="loader-ring-title"
        >
          <title id="loader-ring-title">Loading orbital rings</title>
          <desc>Animated concentric rings representing Aram, Porul, and Inbam.</desc>
          <circle
            cx="48"
            cy="48"
            r="44"
            fill="none"
            stroke="#f59e0b"
            strokeOpacity="0.35"
            strokeWidth="2"
            strokeDasharray="64 24"
            style={{ transformOrigin: "48px 48px", animation: "spinSlow 5s linear infinite" }}
          />
          <circle
            cx="48"
            cy="48"
            r="38"
            fill="none"
            stroke="#10b981"
            strokeOpacity="0.5"
            strokeWidth="1.75"
            strokeDasharray="48 18"
            style={{ transformOrigin: "48px 48px", animation: "spinReverse 3.6s linear infinite" }}
          />
        </svg>
        <img
          src={dataUrl("/logo.svg")}
          alt="Thirukkural 3D Universe logo"
          width={64}
          height={64}
          className="relative h-16 w-16 rounded-full"
        />
      </div>
      <div className="space-y-1.5">
        <h1 className="font-tamil text-xl font-bold tracking-wide sm:text-2xl">
          திருக்குறள் பிரபஞ்சம்
        </h1>
        <p className="text-sm opacity-75">
          Loading 133 Athikarams &amp; 1,330 Kurals…
        </p>
      </div>
    </div>
  );
}

const UniverseExperience = dynamic(() => import("./UniverseExperience"), {
  ssr: false,
  loading: () => <UniverseLoadingFallback />,
});

export default function UniverseClientLoader() {
  return <UniverseExperience />;
}
