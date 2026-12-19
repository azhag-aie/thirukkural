export const BASE_PATH = (process.env.NEXT_PUBLIC_BASE_PATH ?? "").replace(/\/+$/, "");

// Origin only (e.g. "https://<user>.github.io"). In GitHub Actions, set from steps.pages.outputs.origin.
export const SITE_ORIGIN = (
  process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:4173"
).replace(/\/+$/, "");

export const SITE_URL = `${SITE_ORIGIN}${BASE_PATH}`;

export const SITE_NAME_TA = "திருக்குறள் பிரபஞ்சம்";
export const SITE_NAME_EN = "Thirukkural 3D Universe";

export function absUrl(path: string): string {
  const clean = path.startsWith("/") ? path : `/${path}`;
  return `${SITE_URL}${clean}`;
}

export function withBase(path: string): string {
  const clean = path.startsWith("/") ? path : `/${path}`;
  return `${BASE_PATH}${clean}`;
}

export const WIKIDATA = {
  tirukkural: "https://www.wikidata.org/wiki/Q2167085",
  thiruvalluvar: "https://www.wikidata.org/wiki/Q2353373",
  muVaradarajan: "https://www.wikidata.org/wiki/Q13650996",
  mKarunanidhi: "https://www.wikidata.org/wiki/Q470875",
  solomonPappaiah: "https://www.wikidata.org/wiki/Q7558728",
} as const;

export const BOOK_ENTITY_ABOUT = [
  {
    "@type": "Thing",
    name: "Tirukkural",
    alternateName: ["திருக்குறள்", "Thirukkural"],
    sameAs: WIKIDATA.tirukkural,
  },
  {
    "@type": "Person",
    name: "Thiruvalluvar",
    alternateName: ["திருவள்ளுவர்", "Valluvar"],
    sameAs: WIKIDATA.thiruvalluvar,
  },
];

export const COMMENTATOR_ENTITIES = [
  {
    "@type": "Person",
    name: "Mu. Varadarajan",
    alternateName: ["மு. வரதராசனார்", "மு.வ."],
    sameAs: WIKIDATA.muVaradarajan,
  },
  {
    "@type": "Person",
    name: "M. Karunanidhi",
    alternateName: ["கலைஞர் மு. கருணாநிதி", "கலைஞர்"],
    sameAs: WIKIDATA.mKarunanidhi,
  },
  {
    "@type": "Person",
    name: "Solomon Pappaiah",
    alternateName: ["சாலமன் பாப்பையா"],
    sameAs: WIKIDATA.solomonPappaiah,
  },
];

export const FAQS: Array<{ q: string; a: string; qTa: string; aTa: string }> = [
  {
    q: "How many chapters and couplets are in the Thirukkural?",
    a: "The Thirukkural contains exactly 133 Athikarams (chapters) and 1,330 Kurals (two-line couplets), with 10 Kurals in each chapter, divided into three books: Aram (38 chapters), Porul (70 chapters), and Inbam (25 chapters).",
    qTa: "திருக்குறளில் எத்தனை அதிகாரங்களும் குறள்களும் உள்ளன?",
    aTa: "திருக்குறளில் மொத்தம் 133 அதிகாரங்களும் 1,330 குறள்களும் உள்ளன. அறத்துப்பால் (38), பொருட்பால் (70), இன்பத்துப்பால் (25) என மூன்று பால்களாகப் பிரிக்கப்பட்டுள்ளது.",
  },
  {
    q: "Which Tamil commentaries (Urai) are included?",
    a: "Every Kural includes three renowned Tamil commentaries side by side: Mu. Varadarajanar (மு.வ.), Kalaignar M. Karunanidhi (கலைஞர்), and Solomon Pappaiah (சாலமன் பாப்பையா), plus English translation, explanation, and transliteration.",
    qTa: "எந்தெந்த தமிழ் உரைகள் வழங்கப்பட்டுள்ளன?",
    aTa: "ஒவ்வொரு குறளுக்கும் மு. வரதராசனார் (மு.வ.), கலைஞர் மு. கருணாநிதி, சாலமன் பாப்பையா ஆகிய மூவரின் தமிழ் உரைகளும், ஆங்கில மொழிபெயர்ப்பும் இடம்பெற்றுள்ளன.",
  },
  {
    q: "What are the four 3D views in Thirukkural 3D Universe?",
    a: "Users can switch instantly between Cosmic Universe (3 spiral/binary galaxies), 3D Life Helix (5 human lifecycle stages), Kural Gravity Wells (4 toggleable foundational virtues), and Ullurai Mirror (5 nature motif totems linked to ethics).",
    qTa: "திருக்குறள் பிரபஞ்சத்தின் நான்கு 3D காட்சிகள் யாவை?",
    aTa: "பிரபஞ்சம், வாழ்வியல் சுருள் (5 நிலைகள்), அற ஈர்ப்பு (4 அடிப்படை அறங்கள்), உள்ளுறை ஆடி (5 இயற்கை படிமங்கள்) ஆகிய நான்கு காட்சிகளுக்கு உடனடியாக மாறலாம்.",
  },
  {
    q: "Does the site support Tamil audio recitation?",
    a: "Yes. Every Kural includes one-tap Tamil audio recitation powered by the browser Web Speech API (ta-IN). Install a Tamil OS voice pack for the best pronunciation.",
    qTa: "குறள்களைத் தமிழில் ஒலியாகக் கேட்க முடியுமா?",
    aTa: "ஆம். உலாவியின் Web Speech API (ta-IN) மூலம் ஒவ்வொரு குறளையும் தமிழில் ஒலியாகக் கேட்கலாம்.",
  },
];

export const LAST_MOD = "2026-12-19";
