export interface SpeechResult {
  ok: boolean;
  reason?: string;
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

export function speakTamil(
  text: string,
  callbacks?: { onEnd?: () => void; onError?: (msg: string) => void }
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
