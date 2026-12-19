import type { Metadata, Viewport } from "next";
import { Inter, Noto_Serif_Tamil } from "next/font/google";
import "./globals.css";
import { SITE_NAME_EN, SITE_NAME_TA, SITE_URL, absUrl } from "@/lib/site";

const notoSerifTamil = Noto_Serif_Tamil({
  subsets: ["tamil"],
  weight: ["400", "600", "700"],
  variable: "--font-tamil",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL + "/"),
  title: `${SITE_NAME_TA} — ${SITE_NAME_EN}`,
  description:
    "Explore all 133 Athikarams and 1,330 Kurals of Thirukkural (திருக்குறள்) in 4 interactive 3D worlds with Mu.Va., Kalaignar & Solomon Pappaiah commentaries.",
  alternates: {
    canonical: absUrl("/"),
    languages: {
      en: absUrl("/"),
      ta: absUrl("/"),
      "x-default": absUrl("/"),
    },
    types: {
      "text/markdown": absUrl("/md/index.md"),
    },
  },
  openGraph: {
    type: "website",
    url: absUrl("/"),
    siteName: `${SITE_NAME_TA} — ${SITE_NAME_EN}`,
    title: `${SITE_NAME_TA} — ${SITE_NAME_EN}`,
    description:
      "Interactive 3D exploration of 133 Athikarams and 1,330 Kurals with Tamil commentaries, English translations, and voice recitation.",
    locale: "ta_IN",
    alternateLocale: ["en_US"],
    images: [
      {
        url: absUrl("/og-image.svg"),
        width: 1200,
        height: 630,
        alt: "திருக்குறள் பிரபஞ்சம் — Thirukkural 3D Universe",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: `${SITE_NAME_TA} — ${SITE_NAME_EN}`,
    description:
      "Explore 133 Athikarams & 1,330 Kurals across 4 interactive 3D worlds with 3 Tamil commentaries.",
    images: [absUrl("/og-image.svg")],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover",
  themeColor: "#050711",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="ta"
      data-theme="cosmic-dark"
      className={`${notoSerifTamil.variable} ${inter.variable}`}
      suppressHydrationWarning
    >
      <body className="overflow-hidden antialiased select-none">
        {children}
      </body>
    </html>
  );
}
