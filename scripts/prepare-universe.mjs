import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const INPUT_PATH = path.join(ROOT, "src", "data", "thirukkural_athikaram_wise.json");
const INDEX_OUT = path.join(ROOT, "src", "data", "universe-index.json");
const KURALS_DIR = path.join(ROOT, "public", "data", "kurals");
const SEARCH_OUT = path.join(ROOT, "public", "data", "search-corpus.json");
const CONCORDANCE_OUT = path.join(ROOT, "public", "data", "concordance-index.json");
const PROSODY_OUT = path.join(ROOT, "public", "data", "prosody-index.json");

// Unicode-aware Tamil grapheme counter (UTF-16 code units undercount base+vowel-sign words like மழை/கண்)
const TA_SEGMENTER = new Intl.Segmenter("ta", { granularity: "grapheme" });
const PUNCT_RE = /[.,;?!:"'()\[\]{}\u200B-\u200D\uFEFF]/g;
const graphemeCount = (s) => [...TA_SEGMENTER.segment(s)].length;
const cleanTamilToken = (tok) => tok.replace(PUNCT_RE, "").trim();

// High-frequency grammatical/metrical fragments that produce noisy concordance rays
const STOPWORD_ROOTS = new Set([
  "படும்", "படு", "தரும்", "தரு", "கெடும்", "கெடு", "விடல்", "விடு", "விடும்",
  "யவர்", "தவர்", "பவர்", "வார்", "தார்", "உடைய", "எல்லாம்", "எல்லா", "எனின்",
  "என", "எனல்", "என்று", "என்னும்", "வேண்டும்", "கொளல்", "தற்று", "தில்",
  "அரிது", "இனிது", "நன்று", "கொல்லோ", "ஆற்றின்", "செயின்", "செயல்", "செய்யும்",
  "பெறின்", "இல்", "இல்லை", "அல்ல", "அல்லது", "அல்லால்", "அது", "அதை", "அதன்",
  "இது", "இதை", "இதன்", "உள்ள", "உண்டு", "உண்டோ", "மற்று", "தாமே", "தானே",
  "தமக்கு", "தமது", "பிறர்", "பிற", "தக்க", "போல", "ஆக", "ஆயின்", "ஆகிய",
  "எவன்", "யாது", "யாரும்", "மிக", "மிகு", "நிலை", "வகையான்", "வகை", "மாட்டு",
  "உலகு", "உலகம்", "உலகத்து", "இன்பம்", "இன்னா", "துடைத்து", "துணை",
  "அன்றி", "அன்றோ", "என்ப", "என்பது", "என்பர்", "மன்னர்", "வேந்தன்", "கண்ணும்",
  "கடை", "தலை", "வேண்ட", "வேண்டா", "பொருட்டு", "குறித்து", "வந்து", "சென்று",
  "கொண்டு", "நின்று", "கண்டு", "உற்று", "அற்றால்", "அற்றே", "போல்", "யார்",
]);

// Combining vowel-sign Tamil suffix patterns ordered longest-first
const TA_SUFFIX_RULES = [
  // Plural + case suffixes
  ["ங்களின்", ""],
  ["ங்களால்", ""],
  ["ங்களில்", ""],
  ["ங்களை", ""],
  ["ங்கள்", ""],
  // Geminated த்த + case suffixes (e.g., காலத்தின் -> காலம்)
  ["த்திற்கு", "ம்"],
  ["த்தோடு", "ம்"],
  ["த்தால்", "ம்"],
  ["த்தின்", "ம்"],
  ["த்தில்", "ம்"],
  ["த்தைப்", "ம்"],
  ["த்தை", "ம்"],
  ["த்து", "ம்"],
  // Dative / instrumental / locative / genitive / sociative (combining signs, NOT standalone vowels)
  ["ிற்கும்", ""],
  ["ிற்கு", ""],
  ["ினால்", ""],
  ["ினில்", ""],
  ["ினும்", ""],
  ["க்கும்", ""],
  ["க்கு", ""],
  ["க்கே", ""],
  ["யால்", ""],
  ["யின்", ""],
  ["யில்", ""],
  ["யும்", ""],
  ["யை", ""],
  ["யோ", ""],
  ["ால்", ""],
  ["ில்", ""],
  ["ின்", ""],
  ["ோடு", ""],
  ["ுடன்", ""],
  ["உம்", ""],
  ["ும்", ""],
  ["ை", ""],
  ["ோ", ""],
  ["ே", ""],
];

function stripSandhiPulli(w) {
  return w.replace(/[கசதப]்$/u, "");
}

function generateStemCandidates(rawToken) {
  const cleaned = stripSandhiPulli(cleanTamilToken(rawToken));
  if (!cleaned) return [];
  const candidates = [cleaned];
  for (const [suf, replaceWith] of TA_SUFFIX_RULES) {
    if (!cleaned.endsWith(suf)) continue;
    const stem = cleaned.slice(0, -suf.length);
    if (graphemeCount(stem) < 2) continue;
    const base = stripSandhiPulli(stem + replaceWith);
    candidates.push(base);
    if (!replaceWith) {
      // Collapse doubled nasal/liquid first (e.g., கண்ணும் -> கண்ண -> கண்)
      if (/([ணனலள])\u0BCD\1$/u.test(base)) {
        candidates.push(base.slice(0, -1) + "\u0BCD");
      }
      // If stripping left a bare consonant (e.g., கடல, பொருள, அன்ப), try pulli and -ு endings
      if (/[\u0B95-\u0BB9]$/u.test(base)) {
        candidates.push(`${base}்`);
        candidates.push(`${base}ு`);
      }
    }
    break;
  }
  return [...new Set(candidates.filter((c) => graphemeCount(c) >= 2))];
}

// Deterministic PRNG (Mulberry32) so builds are reproducible
function createRng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rng = createRng(1330133);
const round2 = (n) => Math.round(n * 100) / 100;
const roundVec = (v) => [round2(v[0]), round2(v[1]), round2(v[2])];

function mapPaalKey(paal) {
  if (paal === "அறத்துப்பால்") return "aram";
  if (paal === "பொருட்பால்") return "porul";
  return "inbam";
}

function mapPaalDisplay(paalKey) {
  if (paalKey === "aram") return "அறத்துப்பால்";
  if (paalKey === "porul") return "பொருட்பால்";
  return "இன்பத்துப்பால்";
}

// 13 core Tamil root concepts with safe stems (avoid ambiguous short substrings like bare பூ / நீர்)
const CONCEPTS = [
  { key: "மழை", stems: ["மழை", "வான்சிறப்பு", "முகில்", "மாரி", "பெயல்", "நீரின்றி", "வான்புகழ்", "வானம்"] },
  { key: "அன்பு", stems: ["அன்பு", "அன்பின்", "அன்பிலார்", "அன்பில்", "அன்போ", "பாசம்"] },
  { key: "அறம்", stems: ["அறம்", "அறன்", "அறத்து", "அறனே", "தரும"] },
  { key: "அறிவு", stems: ["அறிவு", "அறிவார்", "அறிந்த", "அறிதல்", "அறிவுடை", "மெய்ப்பொருள்"] },
  { key: "கல்வி", stems: ["கல்வி", "கற்ற", "கற்க", "கற்று", "கல்லா", "கேள்வி"] },
  { key: "நட்பு", stems: ["நட்பு", "நட்ட", "நண்பு", "கேண்மை", "தோழமை", "நண்பர்"] },
  { key: "பொருள்", stems: ["பொருள்", "செல்வம்", "பொருளை", "விழுச்செல்வ"] },
  { key: "வாய்மை", stems: ["வாய்மை", "பொய்", "மெய்ம்மை", "உண்மை", "பொய்யாமை"] },
  { key: "காலம்", stems: ["காலம்", "காலத்", "பொழுது", "ஞாலம்", "காலமறி"] },
  { key: "கடல்", stems: ["கடல்", "ஆழி", "புணரி", "அலைகடல்", "வேலை", "பிறவிப் பெருங்கடல்"] },
  { key: "மலர்", stems: ["மலர்", "அனிச்ச", "தாமரை", "குவளை", "நறுமலர்", "பூவ", "பூப்"] },
  { key: "உழவு", stems: ["உழவு", "உழவர்", "ஏரின்", "ஏரும்", "உழுது", "விளை", "பயிர்"] },
  { key: "மருந்து", stems: ["மருந்து", "நோய்", "பிணி", "உணவு", "மருத்து", "உண்டி", "தீர்க்கும்"] },
];

// 5 Ullurai nature motifs floating above the mirror plane
const ULLURAI_META = [
  {
    id: "rain",
    tamil: "மழை",
    english: "Rain",
    concept: "மழை",
    color: "#38bdf8",
    pos: [-13.5, 8.2, -3.5],
    anchorChapters: [2, 5, 22, 55, 56],
  },
  {
    id: "ocean",
    tamil: "கடல்",
    english: "Ocean",
    concept: "கடல்",
    color: "#2dd4bf",
    pos: [-6.8, 8.8, 4.5],
    anchorChapters: [1, 2, 78, 117, 118],
  },
  {
    id: "lotus",
    tamil: "மலர்",
    english: "Lotus",
    concept: "மலர்",
    color: "#f472b6",
    pos: [0, 9.2, -5.2],
    anchorChapters: [1, 110, 112, 124, 131],
  },
  {
    id: "farming",
    tamil: "உழவு",
    english: "Farming",
    concept: "உழவு",
    color: "#f59e0b",
    pos: [6.8, 8.8, 4.5],
    anchorChapters: [104, 74, 2, 24, 103],
  },
  {
    id: "medicine",
    tamil: "மருந்து",
    english: "Medicine",
    concept: "மருந்து",
    color: "#10b981",
    pos: [13.5, 8.2, -3.5],
    anchorChapters: [95, 32, 110, 111, 125],
  },
];

// 4 foundational virtue gravity wells
const VIRTUES = [
  {
    id: "anbudaimai",
    chapterId: 8,
    tamil: "அன்புடைமை",
    english: "Love & Compassion",
    color: "#f59e0b",
    pos: [-11.5, -1.6, -7.2],
    depth: 6.2,
    radius: 7.4,
    // Primary dependent chapters across Aram, Porul, Inbam
    direct: [9, 10, 11, 16, 23, 25, 26, 32, 33, 55, 58, 99, 100, 109, 110, 111, 112, 113, 114, 115, 116, 117, 118, 119, 120, 121, 122, 123, 124, 125, 126, 127, 128, 129, 130, 131, 132, 133],
    concepts: ["அன்பு", "அறம்", "மலர்"],
  },
  {
    id: "kalvi",
    chapterId: 40,
    tamil: "கல்வி",
    english: "Learning & Wisdom",
    color: "#10b981",
    pos: [11.5, -1.6, -7.2],
    depth: 6.0,
    radius: 7.4,
    direct: [39, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 64, 65, 66, 67, 68, 69, 70, 71, 72, 73, 76, 95, 104],
    concepts: ["கல்வி", "அறிவு", "காலம்"],
  },
  {
    id: "vaimai",
    chapterId: 30,
    tamil: "வாய்மை",
    english: "Veracity & Integrity",
    color: "#38bdf8",
    pos: [-10.2, -1.6, 8.2],
    depth: 5.8,
    radius: 7.1,
    direct: [12, 13, 14, 15, 17, 18, 19, 20, 21, 27, 28, 29, 31, 34, 35, 36, 37, 38, 55, 56, 57, 60, 61, 62, 63, 66, 96, 97, 98, 101, 102, 103, 105, 106, 107, 108],
    concepts: ["வாய்மை", "அறம்", "பொருள்"],
  },
  {
    id: "natpu",
    chapterId: 79,
    tamil: "நட்பு",
    english: "Friendship & Alliance",
    color: "#f43f5e",
    pos: [10.2, -1.6, 8.2],
    depth: 5.9,
    radius: 7.1,
    direct: [5, 6, 7, 22, 24, 51, 52, 59, 74, 75, 77, 78, 80, 81, 82, 83, 84, 85, 86, 87, 88, 89, 90, 91, 92, 93, 94, 109, 113, 127],
    concepts: ["நட்பு", "கடல்", "மருந்து"],
  },
];

// 5 Human Lifecycle Stages (100% coverage of chapters 1..133)
const LIFE_STAGES = [
  {
    id: "maanavan",
    tamil: "மாணவன்",
    english: "Student",
    subtitle: "Foundations & Learning",
    color: "#38bdf8",
    cameraY: -10,
    chapters: [1, 2, 3, 4, 40, 41, 42, 43],
  },
  {
    id: "illarathaan",
    tamil: "இல்லறத்தான்",
    english: "Householder",
    subtitle: "Virtuous Family Life",
    color: "#f59e0b",
    cameraY: -11,
    chapters: Array.from({ length: 20 }, (_, i) => i + 5), // 5..24
  },
  {
    id: "thalaivan",
    tamil: "தலைவன்",
    english: "Leader",
    subtitle: "Statecraft & Society",
    color: "#10b981",
    cameraY: 1.5,
    chapters: [
      39,
      ...Array.from({ length: 35 }, (_, i) => i + 44), // 44..78
      ...Array.from({ length: 13 }, (_, i) => i + 96), // 96..108
    ],
  },
  {
    id: "saanron",
    tamil: "சான்றோன்",
    english: "Sage",
    subtitle: "Renunciation & Fellowship",
    color: "#a78bfa",
    cameraY: 4.5,
    chapters: [
      ...Array.from({ length: 14 }, (_, i) => i + 25), // 25..38
      ...Array.from({ length: 17 }, (_, i) => i + 79), // 79..95
    ],
  },
  {
    id: "kaadhalan",
    tamil: "காதலன்",
    english: "Lover",
    subtitle: "Union & Eternal Devotion",
    color: "#f43f5e",
    cameraY: 14.5,
    chapters: Array.from({ length: 25 }, (_, i) => i + 109), // 109..133
  },
];

// Gaussian well elevation matching GravityGrid.tsx formula
export function wellElevation(x, z) {
  let y = 0;
  for (const v of VIRTUES) {
    const dx = x - v.pos[0];
    const dz = z - v.pos[2];
    const d2 = dx * dx + dz * dz;
    const sigma2 = (v.radius * 0.62) ** 2;
    y -= v.depth * Math.exp(-d2 / (2 * sigma2));
  }
  return y;
}

// Galaxy coordinate generator with gentle inclination
function spiralPoint(center, idx, total, arms, maxRadius, armTwist, tiltX, tiltZ, spreadY) {
  const frac = (idx + 0.5) / total;
  const r = 1.6 + Math.pow(frac, 0.72) * maxRadius;
  const arm = idx % arms;
  const baseAngle = (arm / arms) * Math.PI * 2;
  const angle = baseAngle + frac * armTwist + (rng() - 0.5) * 0.34;
  let x = Math.cos(angle) * r;
  let y = (rng() - 0.5) * spreadY * (1 - frac * 0.35);
  let z = Math.sin(angle) * r;

  // Rotate around X
  const cy = y * Math.cos(tiltX) - z * Math.sin(tiltX);
  const cz = y * Math.sin(tiltX) + z * Math.cos(tiltX);
  y = cy;
  z = cz;

  // Rotate around Z
  const cx = x * Math.cos(tiltZ) - y * Math.sin(tiltZ);
  const cy2 = x * Math.sin(tiltZ) + y * Math.cos(tiltZ);
  x = cx;
  y = cy2;

  return [x + center[0], y + center[1], z + center[2]];
}

// Binary nebula for Inbam (Kalaviyal + Karpiyal twin lobes)
function binaryNebulaPoint(center, isKarpiyal, idx, total) {
  const lobeOffset = isKarpiyal ? 4.4 : -4.4;
  const lobeCenter = [center[0] + lobeOffset, center[1] + (isKarpiyal ? 0.9 : -0.9), center[2]];
  const frac = (idx + 0.4) / Math.max(total, 1);
  const r = 1.3 + Math.pow(frac, 0.78) * (isKarpiyal ? 5.6 : 3.8);
  const angle = idx * 2.399963 + (rng() - 0.5) * 0.35; // Golden angle distribution
  const y = (rng() - 0.5) * 2.8 + Math.sin(angle * 2) * 0.7;
  const x = Math.cos(angle) * r;
  const z = Math.sin(angle) * r * 0.78;
  return [lobeCenter[0] + x, lobeCenter[1] + y, lobeCenter[2] + z];
}

function main() {
  if (!fs.existsSync(INPUT_PATH)) {
    throw new Error(`Input dataset not found at ${INPUT_PATH}`);
  }

  const raw = JSON.parse(fs.readFileSync(INPUT_PATH, "utf-8"));
  if (!Array.isArray(raw) || raw.length !== 133) {
    throw new Error(`Expected 133 athikarams, got ${raw?.length}`);
  }

  fs.mkdirSync(path.dirname(INDEX_OUT), { recursive: true });
  fs.mkdirSync(KURALS_DIR, { recursive: true });
  fs.mkdirSync(path.dirname(SEARCH_OUT), { recursive: true });

  const aramChapters = raw.filter((c) => mapPaalKey(c.paal) === "aram");
  const porulChapters = raw.filter((c) => mapPaalKey(c.paal) === "porul");
  const inbamChapters = raw.filter((c) => mapPaalKey(c.paal) === "inbam");
  const kalaviyalChapters = inbamChapters.filter((c) => c.iyal === "களவியல்");
  const karpiyalChapters = inbamChapters.filter((c) => c.iyal !== "களவியல்");

  // Map chapter -> concept scores + matching kural numbers
  const chapterConceptScores = new Map();
  const conceptToChapters = new Map(CONCEPTS.map((c) => [c.key, []]));
  const motifMatches = new Map(ULLURAI_META.map((m) => [m.id, { chapters: new Map(), kurals: [] }]));
  const chapterHermeneutics = new Map(); // id -> { spread, domVoice, voiceShare }
  const chapterStyle = new Map(); // id -> { p: [mv,kl,sp], q: [mv,kl,sp] }
  const chapterPolarity = new Map(); // id -> { polarity: [taNeg,enNeg,simile,isNegTitle], simileKurals }
  const prosodyEntries = new Array(1330);
  const prosodyTotals = { eb: 0, ee: 0, mb: 0, me: 0, rep: 0, s53: 0, iy: 0 };
  const TA_NEG_RE = /இல்ல|இல்லை|இலர்|இலன்|இல|இன்றி|அல்ல|அல்லது|அல்லா|வேண்டா|வேண்டாம்|ஒழி|தீமை|தீய|கொல்லா|பொய்யா|கள்ளா|அற்ற/;
  const EN_NEG_RE = /\b(no|not|never|nor|nothing|none|without|cannot)\b/i;
  const SIMILE_SAFE_RE = /(?:^|\s)(?:போல்|போல|போலும்|அன்ன|ஒப்ப|நிகர்)(?:\s|$)|போல\s|போல்\s|அற்று$|அற்றே$|அற்றால்(?:\s|$)|ஏய்ப்ப(?:\s|$)|அன்ன(?:\s|$)/;
  const NEG_TITLE_RE = /ாமை$|ன்மை$/;

  const URAI_STOP_WORDS = new Set([
    "ஒரு", "என்று", "என்பது", "அது", "அவன்", "அவர்", "அந்த", "இந்த", "இல்லை", "உள்ளது", "ஆகும்",
    "வேண்டும்", "கொண்டு", "செய்து", "வரும்", "தரும்", "பெரும்", "மிகவும்", "எல்லா", "மற்றும்",
    "அதனால்", "ஆனால்", "எனவே", "கூட", "விட", "போல", "போல்", "மட்டும்", "தான்", "தனது", "தம்",
    "அவரது", "தன்", "அவர்க்கு", "தனக்கு", "இருந்து", "இருந்த", "இருக்கும்", "கொண்ட", "உடைய",
    "பிறர்", "பொருள்", "வாழ்வு", "வாழ்க்கை", "கூறினார்", "கூறிய", "நல்ல", "தீய", "பெரிய",
    "கொள்ள", "செய்ய", "கூடும்", "இல்லாமல்", "அல்லது", "எந்த", "யாவரும்", "அறிந்து",
    "இதன்", "அதன்", "பின்", "முன்", "மீது", "உடன்", "போது", "வரை", "இங்கு", "அங்கு", "ஏன்",
    "மனிதன்", "மக்களுக்கு", "என்னும்", "எனினும்", "ஆகிய", "படும்", "விட்டால்", "உண்டாகும்",
    "காரணம்", "அவர்களின்", "அவருக்கு", "தமது", "நமக்கு", "நமது", "நாம்", "அதை", "இதை",
  ]);

  const stem3Graphemes = (text) => {
    const words = text.replace(PUNCT_RE, " ").split(/\s+/).map((w) => w.trim()).filter(Boolean);
    const stems = new Set();
    for (const w of words) {
      if (graphemeCount(w) < 2 || URAI_STOP_WORDS.has(w) || STOPWORD_ROOTS.has(w)) continue;
      const clean = stripSandhiPulli(w);
      const grs = [...TA_SEGMENTER.segment(clean)].map((x) => x.segment);
      if (grs.length < 2) continue;
      stems.add(grs.slice(0, Math.min(3, grs.length)).join(""));
    }
    return stems;
  };

  const jaccardSim = (a, b) => {
    if (a.size === 0 && b.size === 0) return 1;
    let inter = 0;
    for (const x of a) if (b.has(x)) inter += 1;
    return inter / Math.max(1, a.size + b.size - inter);
  };

  const kuralWordingSpread = (mv, kl, sp) => {
    const sMv = stem3Graphemes(mv);
    const sKl = stem3Graphemes(kl);
    const sSp = stem3Graphemes(sp);
    const meanSim = (jaccardSim(sMv, sKl) + jaccardSim(sKl, sSp) + jaccardSim(sMv, sSp)) / 3;
    return Math.round((1 - meanSim) * 1000) / 1000;
  };

  // Compute top-8 intra-chapter Kural similarity links [i, j, sharedStemCount] (0 <= i < j < 10)
  const computeIntraLinks = (kurals) => {
    const stemSets = kurals.map((k) => stem3Graphemes(`${k.line1} ${k.line2}`));
    const pairs = [];
    for (let i = 0; i < stemSets.length; i++) {
      for (let j = i + 1; j < stemSets.length; j++) {
        let shared = 0;
        for (const st of stemSets[i]) if (stemSets[j].has(st)) shared += 1;
        if (shared >= 1) pairs.push([i, j, shared]);
      }
    }
    return pairs
      .sort((a, b) => b[2] - a[2] || a[0] - b[0] || a[1] - b[1])
      .slice(0, 8);
  };

  const searchCorpus = [];

  for (const ch of raw) {
    const scores = {};
    const paalKey = mapPaalKey(ch.paal);
    const paalDisplay = mapPaalDisplay(paalKey);
    const titleBlob = ch.athikaram_tamil;

    for (const c of CONCEPTS) {
      let score = 0;
      for (const s of c.stems) {
        if (titleBlob.includes(s)) score += 6;
      }
      let kuralHits = [];
      for (const k of ch.kurals) {
        const kText = `${k.line1} ${k.line2}`;
        const uText = k.urai?.mu_varadarajanar ?? "";
        let hit = false;
        for (const s of c.stems) {
          if (kText.includes(s)) {
            score += 3;
            hit = true;
          } else if (uText.includes(s)) {
            score += 1;
            hit = true;
          }
        }
        if (hit) kuralHits.push(k.kural_number);
      }
      if (score > 0) {
        scores[c.key] = score;
        conceptToChapters.get(c.key).push({ id: ch.athikaram_number, score, kuralHits });
      }
    }

    // Track Ullurai motif matches with anchor boosting
    for (const m of ULLURAI_META) {
      const mEntry = motifMatches.get(m.id);
      const conceptDef = CONCEPTS.find((c) => c.key === m.concept);
      const kHits = [];
      let mScore = m.anchorChapters.includes(ch.athikaram_number) ? 8 : 0;
      for (const k of ch.kurals) {
        const blob = `${k.line1} ${k.line2} ${k.urai?.mu_varadarajanar ?? ""}`;
        if (conceptDef.stems.some((s) => blob.includes(s))) {
          mScore += 2;
          kHits.push(k.kural_number);
        }
      }
      if (mScore >= 2 || m.anchorChapters.includes(ch.athikaram_number)) {
        mEntry.chapters.set(ch.athikaram_number, mScore);
        for (const kn of kHits.slice(0, 6)) {
          mEntry.kurals.push(kn);
        }
      }
    }

    chapterConceptScores.set(ch.athikaram_number, scores);

    // Idea 2 metrics: 3-way scholar wording spread & dominant voice char shares
    let mvLen = 0, klLen = 0, spLen = 0, spreadSum = 0;
    const pCnt = [0, 0, 0]; // "(" gloss count [mv, kl, sp]
    const qCnt = [0, 0, 0]; // "?" rhetorical question count [mv, kl, sp]
    let taNegCount = 0;
    let enNegCount = 0;
    const simileKurals = [];
    const enrichedKurals = ch.kurals.map((k) => {
      const mv = k.urai.mu_varadarajanar;
      const kl = k.urai.kalaignar;
      const sp = k.urai.solomon_pappaiah;
      mvLen += mv.length;
      klLen += kl.length;
      spLen += sp.length;
      if (mv.includes("(")) pCnt[0] += 1;
      if (kl.includes("(")) pCnt[1] += 1;
      if (sp.includes("(")) pCnt[2] += 1;
      if (mv.includes("?")) qCnt[0] += 1;
      if (kl.includes("?")) qCnt[1] += 1;
      if (sp.includes("?")) qCnt[2] += 1;
      const coupletText = `${k.line1} ${k.line2}`;
      if (TA_NEG_RE.test(coupletText)) taNegCount += 1;
      if (EN_NEG_RE.test(k.english_translation)) enNegCount += 1;
      if (SIMILE_SAFE_RE.test(coupletText)) simileKurals.push(k.kural_number);
      const spread = kuralWordingSpread(mv, kl, sp);
      spreadSum += spread;
      const w1 = k.line1.trim().split(/\s+/).filter(Boolean);
      const w2 = k.line2.trim().split(/\s+/).filter(Boolean);
      const seer = [w1.length, w2.length];
      // Prosody bitmask: 1=edugaiBase, 2=edugaiExact, 4=monaiBase, 8=monaiExact, 16=repeat, 32=sandhi53, 64=iyaibuExact
      const g1 = [...TA_SEGMENTER.segment(w1[0] ?? "")].map((x) => x.segment);
      const g2 = [...TA_SEGMENTER.segment(w2[0] ?? "")].map((x) => x.segment);
      const l1g = [...TA_SEGMENTER.segment(k.line1.replace(/\s+/g, ""))].map((x) => x.segment);
      const l2g = [...TA_SEGMENTER.segment(k.line2.replace(/\s+/g, ""))].map((x) => x.segment);
      let mask = 0;
      if (g1[1] && g2[1] && g1[1][0] === g2[1][0]) { mask |= 1; prosodyTotals.eb += 1; }
      if (g1[1] && g2[1] && g1[1] === g2[1]) { mask |= 2; prosodyTotals.ee += 1; }
      if (g1[0] && g2[0] && g1[0][0] === g2[0][0]) { mask |= 4; prosodyTotals.mb += 1; }
      if (g1[0] && g2[0] && g1[0] === g2[0]) { mask |= 8; prosodyTotals.me += 1; }
      if (w1[0] && w1[0] === w2[0]) { mask |= 16; prosodyTotals.rep += 1; }
      if (seer[0] !== 4 || seer[1] !== 3) { mask |= 32; prosodyTotals.s53 += 1; }
      if (l1g.length > 0 && l2g.length > 0 && l1g[l1g.length - 1] === l2g[l2g.length - 1]) { mask |= 64; prosodyTotals.iy += 1; }
      prosodyEntries[k.kural_number - 1] = [mask, l1g.length + l2g.length];
      return {
        n: k.kural_number,
        l1: k.line1,
        l2: k.line2,
        tr: k.transliteration,
        en: k.english_translation,
        ex: k.english_explanation,
        u: { mv, kl, sp },
        spread,
        seer,
      };
    });
    chapterStyle.set(ch.athikaram_number, { p: pCnt, q: qCnt });
    chapterPolarity.set(ch.athikaram_number, {
      polarity: [taNegCount, enNegCount, simileKurals.length, NEG_TITLE_RE.test(ch.athikaram_tamil) ? 1 : 0],
      simileKurals,
    });
    const totalVoiceLen = Math.max(1, mvLen + klLen + spLen);
    const domVoice = mvLen >= klLen && mvLen >= spLen ? "mv" : klLen >= spLen ? "kl" : "sp";
    chapterHermeneutics.set(ch.athikaram_number, {
      spread: Math.round((spreadSum / enrichedKurals.length) * 1000) / 1000,
      domVoice,
      voiceShare: {
        mv: Math.round((mvLen / totalVoiceLen) * 1000) / 1000,
        kl: Math.round((klLen / totalVoiceLen) * 1000) / 1000,
        sp: Math.round((spLen / totalVoiceLen) * 1000) / 1000,
      },
    });

    // Idea 4 metrics: intra-chapter 10x10 Kural similarity links
    const intraLinks = computeIntraLinks(ch.kurals);

    // Emit per-chapter detail file for instant drawer open
    const chapterDetail = {
      id: ch.athikaram_number,
      tamil: ch.athikaram_tamil,
      english: ch.athikaram_english,
      paalKey,
      paal: paalDisplay,
      sourcePaal: ch.paal,
      iyal: ch.iyal,
      kurals: enrichedKurals,
      intraLinks,
    };
    fs.writeFileSync(
      path.join(KURALS_DIR, `${ch.athikaram_number}.json`),
      JSON.stringify(chapterDetail),
      "utf-8"
    );

    // Compact search corpus entries (Tamil + English + Urai)
    for (const k of ch.kurals) {
      searchCorpus.push({
        c: ch.athikaram_number,
        k: k.kural_number,
        p: paalKey,
        at: ch.athikaram_tamil,
        ae: ch.athikaram_english,
        l: `${k.line1} ${k.line2}`,
        en: k.english_translation,
        u: `${k.urai.mu_varadarajanar} | ${k.urai.kalaignar} | ${k.urai.solomon_pappaiah}`,
      });
    }
  }

  // Cap Ullurai motif chapter sets to crisp, meaningful clusters (10-16 chapters per motif)
  const ulluraiMotifs = ULLURAI_META.map((m) => {
    const entry = motifMatches.get(m.id);
    const sortedChapters = [...entry.chapters.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 14)
      .map(([id]) => id);
    const allowedSet = new Set(sortedChapters);
    const kuralNumbers = [...new Set(entry.kurals)]
      .filter((kn) => allowedSet.has(Math.ceil(kn / 10)))
      .sort((a, b) => a - b)
      .slice(0, 48);

    return {
      id: m.id,
      tamil: m.tamil,
      english: m.english,
      color: m.color,
      pos: roundVec(m.pos),
      chapterIds: sortedChapters,
      kuralNumbers,
    };
  });

  // Build chapter -> motifs lookup
  const chapterMotifs = new Map();
  for (const m of ulluraiMotifs) {
    for (const id of m.chapterIds) {
      if (!chapterMotifs.has(id)) chapterMotifs.set(id, []);
      chapterMotifs.get(id).push(m.id);
    }
  }

  // Build life-stage lookup (each chapter mapped to primary stage + all matching stages)
  const chapterStages = new Map();
  for (const stage of LIFE_STAGES) {
    for (const id of stage.chapters) {
      if (!chapterStages.has(id)) chapterStages.set(id, []);
      chapterStages.get(id).push(stage.id);
    }
  }

  // Idea 3: Soft top-3 gravity dependency weights per chapter (enables continuous re-parenting)
  const chapterDependencies = new Map();
  const gravityEdges = [];
  for (const ch of raw) {
    const id = ch.athikaram_number;
    const paalKey = mapPaalKey(ch.paal);
    const cScores = chapterConceptScores.get(id) || {};
    if (VIRTUES.some((v) => v.chapterId === id)) {
      chapterDependencies.set(id, {});
      continue;
    }
    const candidates = [];
    for (const v of VIRTUES) {
      let w = v.direct.includes(id) ? 0.55 : 0;
      let conceptHit = 0;
      for (const ck of v.concepts) {
        if (cScores[ck]) conceptHit += cScores[ck];
      }
      w += Math.min(0.45, conceptHit * 0.045);
      // Gentle structural Paal prior so multi-well saddle re-parenting works across the full ethics graph
      const paalPrior =
        v.id === "vaimai" && paalKey === "aram"
          ? 0.16
          : v.id === "kalvi" && paalKey === "porul"
            ? 0.16
            : v.id === "anbudaimai" && paalKey === "inbam"
              ? 0.18
              : v.id === "natpu" && paalKey === "porul"
                ? 0.12
                : 0.04;
      w += paalPrior;
      const clamped = round2(Math.min(1, w));
      if (clamped >= 0.12) candidates.push([v.id, clamped]);
    }
    candidates.sort((a, b) => b[1] - a[1]);
    const weights = {};
    for (const [vid, w] of candidates.slice(0, 3)) {
      weights[vid] = w;
    }
    chapterDependencies.set(id, weights);
    for (const [vid, w] of Object.entries(weights)) {
      if (w < 0.18) continue; // Keep edge mesh crisp while preserving soft re-parenting weights in node.dependencies
      const virtue = VIRTUES.find((v) => v.id === vid);
      if (virtue) {
        gravityEdges.push({ source: virtue.chapterId, target: id, virtueId: vid, weight: w });
      }
    }
  }

  // Build pre-computed coordinates for all 4 modes
  const coordsMap = new Map();

  // 1) Cosmic Universe spiral galaxies
  const GALAXY_CENTERS = {
    aram: [-16.5, 2.2, 2.5],
    porul: [12.0, -2.5, -5.5],
    inbam: [1.5, 13.5, 11.5],
  };

  aramChapters.forEach((ch, idx) => {
    coordsMap.set(ch.athikaram_number, {
      universe: roundVec(spiralPoint(GALAXY_CENTERS.aram, idx, aramChapters.length, 3, 12.2, Math.PI * 2.5, 0.42, -0.22, 2.6)),
    });
  });
  porulChapters.forEach((ch, idx) => {
    coordsMap.set(ch.athikaram_number, {
      universe: roundVec(spiralPoint(GALAXY_CENTERS.porul, idx, porulChapters.length, 4, 15.8, Math.PI * 3.1, -0.35, 0.18, 3.2)),
    });
  });
  kalaviyalChapters.forEach((ch, idx) => {
    coordsMap.set(ch.athikaram_number, {
      universe: roundVec(binaryNebulaPoint(GALAXY_CENTERS.inbam, false, idx, kalaviyalChapters.length)),
    });
  });
  karpiyalChapters.forEach((ch, idx) => {
    coordsMap.set(ch.athikaram_number, {
      universe: roundVec(binaryNebulaPoint(GALAXY_CENTERS.inbam, true, idx, karpiyalChapters.length)),
    });
  });

  // 2) Life Helix ascending vertical double-helix + rungs
  const helixRungs = [];
  raw.forEach((ch, i) => {
    const id = ch.athikaram_number;
    const strand = i % 2;
    let y, r, theta;
    if (id <= 38) {
      const t = (id - 1) / 37;
      y = -18 + t * 13;
      r = 7.6 - t * 1.2;
      theta = t * Math.PI * 4.2 + strand * Math.PI;
    } else if (id <= 108) {
      const t = (id - 39) / 69;
      y = -4.2 + t * 13.6;
      r = 6.0 - t * 1.1;
      theta = t * Math.PI * 7.2 + strand * Math.PI;
    } else {
      const t = (id - 109) / 24;
      y = 10.2 + t * 8.8;
      // Twin intertwined strands: Kalaviyal vs Karpiyal clearly offset
      const isKarp = ch.iyal !== "களவியல்";
      r = 4.2 - t * 0.9;
      theta = t * Math.PI * 4.6 + (isKarp ? Math.PI : 0) + (id % 3) * 0.15;
    }
    coordsMap.get(id).helix = roundVec([Math.cos(theta) * r, y, Math.sin(theta) * r]);
    if (i > 0 && i % 2 === 1) {
      helixRungs.push([raw[i - 1].athikaram_number, id]);
    }
  });
  // Add twin bridge rungs at apex between Kalaviyal and Karpiyal
  for (let i = 0; i < Math.min(kalaviyalChapters.length, karpiyalChapters.length); i++) {
    helixRungs.push([kalaviyalChapters[i].athikaram_number, karpiyalChapters[i].athikaram_number]);
  }

  // 3) Gravity Wells coordinates snapped onto warped space-time grid
  const wellCounts = { anbudaimai: 0, kalvi: 0, vaimai: 0, natpu: 0 };
  for (const v of VIRTUES) {
    const wy = wellElevation(v.pos[0], v.pos[2]) + 0.85;
    coordsMap.get(v.chapterId).gravity = roundVec([v.pos[0], wy, v.pos[2]]);
  }
  raw.forEach((ch) => {
    const id = ch.athikaram_number;
    if (VIRTUES.some((v) => v.chapterId === id)) return;
    const deps = chapterDependencies.get(id);
    const ranked = Object.entries(deps).sort((a, b) => b[1] - a[1]);
    const primaryVirtue = VIRTUES.find((v) => v.id === ranked[0][0]);
    const idx = wellCounts[primaryVirtue.id]++;
    // Pull toward weighted centroid when chapter depends on multiple virtues
    let cx = 0, cz = 0, totalW = 0;
    for (const [vid, w] of ranked) {
      const vv = VIRTUES.find((x) => x.id === vid);
      cx += vv.pos[0] * w;
      cz += vv.pos[2] * w;
      totalW += w;
    }
    const baseX = (primaryVirtue.pos[0] * 0.68) + (cx / totalW) * 0.32;
    const baseZ = (primaryVirtue.pos[2] * 0.68) + (cz / totalW) * 0.32;
    const ring = 2.6 + (idx % 6) * 0.92 + Math.floor(idx / 6) * 1.15;
    const angle = idx * 2.399963;
    const x = Math.max(-21.5, Math.min(21.5, baseX + Math.cos(angle) * ring));
    const z = Math.max(-21.5, Math.min(21.5, baseZ + Math.sin(angle) * ring));
    const y = wellElevation(x, z) + 0.55;
    coordsMap.get(id).gravity = roundVec([x, y, z]);
  });

  // 4) Ullurai Mirror submerged coordinates beneath the y=0 water plane
  const motifBuckets = new Map(ulluraiMotifs.map((m) => [m.id, 0]));
  let unmappedIdx = 0;
  raw.forEach((ch) => {
    const id = ch.athikaram_number;
    const motifs = chapterMotifs.get(id) || [];
    if (motifs.length > 0) {
      const primary = ulluraiMotifs.find((m) => m.id === motifs[0]);
      const idx = motifBuckets.get(primary.id);
      motifBuckets.set(primary.id, idx + 1);
      const angle = idx * 2.399963;
      const spread = 1.1 + Math.sqrt(idx) * 1.75;
      const x = primary.pos[0] * 0.88 + Math.cos(angle) * spread;
      const z = primary.pos[2] * 0.88 + Math.sin(angle) * spread;
      const y = -3.4 - (idx % 5) * 1.35 - Math.floor(idx / 5) * 0.55;
      coordsMap.get(id).ullurai = roundVec([x, y, z]);
    } else {
      const idx = unmappedIdx++;
      const angle = idx * 2.399963;
      const r = 6.5 + Math.sqrt(idx) * 2.15;
      const x = Math.cos(angle) * r;
      const z = Math.sin(angle) * (r * 0.72);
      const y = -7.8 - (idx % 4) * 1.25;
      coordsMap.get(id).ullurai = roundVec([x, y, z]);
    }
  });

  // Build deduplicated high-signal cross-chapter conceptLinks (prioritize cross-Paal bridges)
  const linkMap = new Map();
  for (const c of CONCEPTS) {
    const topNodes = conceptToChapters
      .get(c.key)
      .sort((a, b) => b.score - a.score)
      .slice(0, 14);
    for (let i = 0; i < topNodes.length; i++) {
      for (let j = i + 1; j < topNodes.length; j++) {
        const a = topNodes[i];
        const b = topNodes[j];
        const pa = mapPaalKey(raw[a.id - 1].paal);
        const pb = mapPaalKey(raw[b.id - 1].paal);
        const isCrossPaal = pa !== pb;
        // Favor cross-Paal constellation bridges & strong pairs
        if (!isCrossPaal && (i > 4 || j > 5)) continue;
        const lo = Math.min(a.id, b.id);
        const hi = Math.max(a.id, b.id);
        const key = `${lo}-${hi}`;
        if (!linkMap.has(key)) {
          linkMap.set(key, {
            source: lo,
            target: hi,
            concepts: [c.key],
            weight: isCrossPaal ? 1.0 : 0.65,
            crossPaal: isCrossPaal,
          });
        } else {
          const existing = linkMap.get(key);
          if (!existing.concepts.includes(c.key)) existing.concepts.push(c.key);
          existing.weight = round2(Math.min(1.5, existing.weight + 0.35));
        }
      }
    }
  }
  const conceptLinks = [...linkMap.values()]
    .sort((a, b) => (b.crossPaal ? 1 : 0) - (a.crossPaal ? 1 : 0) || b.weight - a.weight)
    .slice(0, 190);

  // Assemble compact nodes array
  const nodes = raw.map((ch) => {
    const id = ch.athikaram_number;
    const paalKey = mapPaalKey(ch.paal);
    const cScores = chapterConceptScores.get(id);
    const topConcepts = Object.entries(cScores)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([k]) => k);
    const herm = chapterHermeneutics.get(id);
    const sty = chapterStyle.get(id);
    const pol = chapterPolarity.get(id);
    return {
      id,
      tamil: ch.athikaram_tamil,
      english: ch.athikaram_english,
      paalKey,
      paal: mapPaalDisplay(paalKey),
      iyal: ch.iyal,
      kuralStart: ch.kurals[0].kural_number,
      kuralEnd: ch.kurals[ch.kurals.length - 1].kural_number,
      concepts: topConcepts,
      lifeStages: chapterStages.get(id) || ["thalaivan"],
      motifs: chapterMotifs.get(id) || [],
      dependencies: chapterDependencies.get(id),
      spread: herm?.spread ?? 0,
      domVoice: herm?.domVoice ?? "mv",
      voiceShare: herm?.voiceShare ?? { mv: 0.33, kl: 0.33, sp: 0.34 },
      styleCounts: sty ?? { p: [0, 0, 0], q: [0, 0, 0] },
      polarity: pol?.polarity ?? [0, 0, 0, 0],
      simileKurals: pol?.simileKurals ?? [],
      coords: coordsMap.get(id),
    };
  });

  const universeIndex = {
    meta: {
      totalAthikarams: nodes.length,
      totalKurals: searchCorpus.length,
      galaxyCenters: GALAXY_CENTERS,
      concepts: CONCEPTS.map((c) => c.key),
    },
    nodes,
    conceptLinks,
    helixRungs,
    lifeStages: LIFE_STAGES,
    gravityWells: VIRTUES.map((v) => ({
      id: v.id,
      chapterId: v.chapterId,
      tamil: v.tamil,
      english: v.english,
      color: v.color,
      pos: roundVec(v.pos),
      depth: v.depth,
      radius: v.radius,
    })),
    gravityEdges,
    ulluraiMotifs,
  };

  fs.writeFileSync(INDEX_OUT, JSON.stringify(universeIndex), "utf-8");
  fs.writeFileSync(SEARCH_OUT, JSON.stringify(searchCorpus), "utf-8");
  fs.writeFileSync(PROSODY_OUT, JSON.stringify({ v: 1, k: prosodyEntries }), "utf-8");

  // Build compact word-as-portal concordance index (public/data/concordance-index.json)
// Boundary-safe Tamil stem match preventing bare-consonant prefix leaks (e.g., தரும matching தரும், கால matching கால், கற்க matching மகற்கு)
const TA_VOWEL_OR_PULLI = /[\u0BBE-\u0BCD]/u;
function matchesConceptStem(tok, st) {
  if (!st || tok === st || stripSandhiPulli(tok) === st) return true;
  if (st.includes(" ")) return false;
  const endsWithBareConsonant = /[\u0B95-\u0BB9]$/u.test(st);
  const checkAfter = (idx) => {
    const next = tok[idx + st.length];
    if (!next) return true;
    // If stem ends in bare consonant (e.g., தரும, கற்க), forbid matching a following pulli/vowel sign that alters the syllable
    return !endsWithBareConsonant || !TA_VOWEL_OR_PULLI.test(next);
  };
  if (tok.startsWith(st) && checkAfter(0)) return true;
  // Allow clean compound-end noun matches (e.g., பெருங்கடல் -> கடல், தம்பொருள் -> பொருள்)
  if (graphemeCount(st) >= 2 && tok.endsWith(st) && !endsWithBareConsonant) return true;
  return false;
}

  // Layer 1: All 13 curated CONCEPTS families (scanning couplet + joined sandhi + Mu.Va. urai)
  const concordanceTerms = {};
  const concordanceAliases = {};
  const conceptKeyByStem = new Map();
  for (const c of CONCEPTS) {
    const kuralSet = new Set();
    for (const ch of raw) {
      for (const k of ch.kurals) {
        const spaced = `${k.line1} ${k.line2}`;
        const joined = spaced.replace(/\s+/g, "");
        const uText = k.urai?.mu_varadarajanar ?? "";
        const hitSpaced = c.stems.some((st) => {
          if (st.includes(" ")) return spaced.includes(st) || joined.includes(st.replace(/\s+/g, ""));
          const pos = spaced.indexOf(st);
          if (pos === -1) return false;
          const next = spaced[pos + st.length];
          if (/[\u0B95-\u0BB9]$/u.test(st) && next && TA_VOWEL_OR_PULLI.test(next)) return false;
          return true;
        });
        if (hitSpaced || c.stems.some((st) => uText.includes(st))) {
          kuralSet.add(k.kural_number);
        }
      }
    }
    const sorted = [...kuralSet].sort((a, b) => a - b);
    if (sorted.length > 0) {
      concordanceTerms[c.key] = { k: sorted, b: "concept", c: c.key };
      for (const st of c.stems) {
        if (!st.includes(" ")) conceptKeyByStem.set(st, c.key);
      }
    }
  }

  // Layer 2: Corpus-wide attested vocabulary across all 1,330 Kurals
  const exactTokenFreq = new Map();
  const exactTokenKurals = new Map();
  const exactTokenChapters = new Map();
  for (const ch of raw) {
    const cid = ch.athikaram_number;
    for (const k of ch.kurals) {
      const seenInKural = new Set();
      for (const rawTok of `${k.line1} ${k.line2}`.split(/\s+/)) {
        const tok = cleanTamilToken(rawTok);
        if (!tok || graphemeCount(tok) < 2) continue;
        if (!seenInKural.has(tok)) {
          seenInKural.add(tok);
          exactTokenFreq.set(tok, (exactTokenFreq.get(tok) ?? 0) + 1);
          if (!exactTokenKurals.has(tok)) exactTokenKurals.set(tok, new Set());
          exactTokenKurals.get(tok).add(k.kural_number);
          if (!exactTokenChapters.has(tok)) exactTokenChapters.set(tok, new Set());
          exactTokenChapters.get(tok).add(cid);
        }
      }
    }
  }

  // Map every cleaned surface token to either a curated concept family or best canonical stem
  const stemGroups = new Map(); // canonical -> { kurals: Set, chapters: Set, surfaces: Set }
  const ensureGroup = (key) => {
    if (!stemGroups.has(key)) {
      stemGroups.set(key, { kurals: new Set(), chapters: new Set(), surfaces: new Set() });
    }
    return stemGroups.get(key);
  };

  const attestedMatch = (tok) => {
    // 1) Boundary-safe curated concept stem check
    for (const [st, cKey] of conceptKeyByStem.entries()) {
      if (matchesConceptStem(tok, st)) {
        return { kind: "concept", key: cKey };
      }
    }
    // 2) Suffix-stripped candidate matching an attested corpus token
    const cands = generateStemCandidates(tok);
    for (let i = 1; i < cands.length; i++) {
      const cand = cands[i];
      if (exactTokenFreq.has(cand) && !STOPWORD_ROOTS.has(cand)) {
        return { kind: "stem", key: cand };
      }
    }
    // 3) Fall back to shortest clean surface/stem bucket
    const base = stripSandhiPulli(tok);
    return { kind: "token", key: base };
  };

  for (const [tok, kSet] of exactTokenKurals.entries()) {
    const chSet = exactTokenChapters.get(tok);
    const match = attestedMatch(tok);
    if (match.kind === "concept") {
      if (tok !== match.key) concordanceAliases[tok] = match.key;
      continue;
    }
    if (STOPWORD_ROOTS.has(tok) || STOPWORD_ROOTS.has(match.key)) continue;
    const grp = ensureGroup(match.key);
    for (const kn of kSet) grp.kurals.add(kn);
    for (const cid of chSet) grp.chapters.add(cid);
    grp.surfaces.add(tok);
  }

  for (const [groupKey, grp] of stemGroups.entries()) {
    if (concordanceTerms[groupKey]) {
      for (const s of grp.surfaces) {
        if (s !== groupKey) concordanceAliases[s] = groupKey;
      }
      continue;
    }
    const chCount = grp.chapters.size;
    if (chCount < 2 || chCount > 40) continue;
    if (STOPWORD_ROOTS.has(groupKey) || graphemeCount(groupKey) < 2) continue;

    // Choose the cleanest, most frequent attested surface form as canonical label
    let canonical = groupKey;
    if (!exactTokenFreq.has(canonical)) {
      canonical = [...grp.surfaces].sort(
        (a, b) => (exactTokenFreq.get(b) ?? 0) - (exactTokenFreq.get(a) ?? 0) || a.length - b.length
      )[0];
    }
    if (STOPWORD_ROOTS.has(canonical) || concordanceTerms[canonical]) continue;

    const basis = grp.surfaces.size > 1 ? "stem" : "exact";
    concordanceTerms[canonical] = {
      k: [...grp.kurals].sort((a, b) => a - b),
      b: basis,
    };
    for (const s of grp.surfaces) {
      if (s !== canonical) concordanceAliases[s] = canonical;
    }
    if (groupKey !== canonical) concordanceAliases[groupKey] = canonical;
  }

  // Prune any dangling aliases
  for (const [alias, target] of Object.entries(concordanceAliases)) {
    if (!concordanceTerms[target]) delete concordanceAliases[alias];
  }

  const concordancePayload = {
    version: 1,
    terms: concordanceTerms,
    aliases: concordanceAliases,
  };
  fs.writeFileSync(CONCORDANCE_OUT, JSON.stringify(concordancePayload), "utf-8");

  // Validation assertions
  const coveredStages = new Set(LIFE_STAGES.flatMap((s) => s.chapters));
  const idxBytes = fs.statSync(INDEX_OUT).size;
  const searchBytes = fs.statSync(SEARCH_OUT).size;
  const concBytes = fs.statSync(CONCORDANCE_OUT).size;
  const prosodyBytes = fs.statSync(PROSODY_OUT).size;
  if (concBytes > 250 * 1024) {
    throw new Error(`concordance-index.json exceeded 250KB budget (${(concBytes / 1024).toFixed(1)}KB)`);
  }
  if (prosodyBytes > 40 * 1024) {
    throw new Error(`prosody-index.json exceeded 40KB budget (${(prosodyBytes / 1024).toFixed(1)}KB)`);
  }

  // Confirm all previously isolated chapters (no conceptLinks edge) now have >=1 concordance portal
  const linkDeg = new Set();
  for (const l of conceptLinks) {
    linkDeg.add(l.source);
    linkDeg.add(l.target);
  }
  const isolatedIds = nodes.filter((n) => !linkDeg.has(n.id)).map((n) => n.id);
  const isolatedCovered = isolatedIds.filter((cid) =>
    raw[cid - 1].kurals.some((k) =>
      `${k.line1} ${k.line2}`.split(/\s+/).some((rt) => {
        const tok = cleanTamilToken(rt);
        return Boolean(concordanceTerms[tok] || concordanceTerms[concordanceAliases[tok]]);
      })
    )
  );

  const multiDepCount = nodes.filter((n) => Object.keys(n.dependencies).length >= 2).length;
  const spreadVals = nodes.map((n) => n.spread);
  const spreadMin = Math.min(...spreadVals).toFixed(3);
  const spreadMax = Math.max(...spreadVals).toFixed(3);

  console.log(
    `[prepare-universe] OK | nodes=${nodes.length} | kurals=${searchCorpus.length} | ` +
    `conceptLinks=${conceptLinks.length} | gravityEdges=${gravityEdges.length} (multiDep=${multiDepCount}/129) | ` +
    `spread=${spreadMin}..${spreadMax} | helixRungs=${helixRungs.length} | stageCoverage=${coveredStages.size}/133 | ` +
    `index=${(idxBytes / 1024).toFixed(1)}KB | search=${(searchBytes / 1024).toFixed(1)}KB | ` +
    `prosody=${(prosodyBytes / 1024).toFixed(1)}KB (eb=${prosodyTotals.eb}, ee=${prosodyTotals.ee}, mb=${prosodyTotals.mb}, me=${prosodyTotals.me}, rep=${prosodyTotals.rep}, s53=${prosodyTotals.s53}, iy=${prosodyTotals.iy}) | ` +
    `concordance=${(concBytes / 1024).toFixed(1)}KB (${Object.keys(concordanceTerms).length} terms, ${Object.keys(concordanceAliases).length} aliases, isolatedCovered=${isolatedCovered.length}/${isolatedIds.length})`
  );
  for (const m of ulluraiMotifs) {
    console.log(`  motif ${m.id} (${m.tamil}): ${m.chapterIds.length} chapters, ${m.kuralNumbers.length} kurals`);
  }
}

main();
