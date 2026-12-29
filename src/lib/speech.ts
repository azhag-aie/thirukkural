export interface SpeechResult {
  ok: boolean;
  reason?: string;
}

export interface SeerBeat {
  line: 0 | 1;
  index: number;
}

export function isSpeechSupported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

export function stopTamilSpeech(): void {
  if (!isSpeechSupported()) return;
  window.speechSynthesis.cancel();
}

export function findTamilVoice(): SpeechSynthesisVoice | null {
  if (!isSpeechSupported()) return null;
  const voices = window.speechSynthesis.getVoices();
  return (
    voices.find((v) => v.lang.toLowerCase() === "ta-in") ??
    voices.find((v) => v.lang.toLowerCase().startsWith("ta")) ??
    null
  );
}

/**
 * Deterministic 4+3 (or 5+3 sandhi) Seer cadence clock so visual beat pulses
 * stay synchronized even on browsers/OSes where ta-IN voices lack boundary events.
 */
export function startSeerBeatClock(
  line1: string,
  line2: string,
  rate: number,
  onBeat: (beat: SeerBeat) => void,
  onDone?: () => void
): () => void {
  const tokens1 = line1.trim().split(/\s+/).filter(Boolean);
  const tokens2 = line2.trim().split(/\s+/).filter(Boolean);
  const schedule: Array<{ beat: SeerBeat; delayMs: number }> = [];
  const scale = 1 / Math.max(0.5, rate);

  tokens1.forEach((tok, idx) => {
    schedule.push({ beat: { line: 0, index: idx }, delayMs: Math.round(Math.max(400, 290 + tok.length * 26) * scale) });
  });
  // Slight classical caesura pause between line 1 and line 2
  tokens2.forEach((tok, idx) => {
    const pause = idx === 0 ? 180 : 0;
    schedule.push({ beat: { line: 1, index: idx }, delayMs: Math.round((Math.max(420, 310 + tok.length * 28) + pause) * scale) });
  });

  let cancelled = false;
  let timer: number | null = null;
  let step = 0;

  const tick = () => {
    if (cancelled) return;
    if (step >= schedule.length) {
      onDone?.();
      return;
    }
    const item = schedule[step];
    onBeat(item.beat);
    step += 1;
    timer = window.setTimeout(tick, item.delayMs);
  };

  tick();
  return () => {
    cancelled = true;
    if (timer != null) window.clearTimeout(timer);
  };
}

export function speakTamil(
  text: string,
  callbacks?: {
    onEnd?: () => void;
    onError?: (msg: string) => void;
    onBoundary?: (charIndex: number) => void;
  }
): SpeechResult {
  if (!isSpeechSupported()) {
    return { ok: false, reason: "Speech synthesis not supported in this browser." };
  }

  stopTamilSpeech();

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "ta-IN";
  utterance.rate = 0.88;
  utterance.pitch = 1.0;

  const voice = findTamilVoice();
  if (voice) {
    utterance.voice = voice;
  }

  utterance.onboundary = (e) => callbacks?.onBoundary?.(e.charIndex);
  utterance.onend = () => callbacks?.onEnd?.();
  utterance.onerror = () =>
    callbacks?.onError?.(
      voice
        ? "Audio playback interrupted."
        : "No Tamil (ta-IN) voice installed on this device."
    );

  window.speechSynthesis.speak(utterance);

  if (!voice) {
    return {
      ok: true,
      reason: "Attempting ta-IN synthesis (install a Tamil OS voice for best recitation).",
    };
  }
  return { ok: true };
}
