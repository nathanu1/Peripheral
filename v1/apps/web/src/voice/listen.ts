/** One-shot speech-to-text for list entry, where the browser offers it. */
interface Recognition {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start(): void;
  abort(): void;
}

function recognitionClass(): (new () => Recognition) | null {
  const w = window as unknown as {
    SpeechRecognition?: new () => Recognition;
    webkitSpeechRecognition?: new () => Recognition;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export const canListen = () => recognitionClass() !== null;

/** Listens for one phrase. Returns a function that stops listening. */
export function listen(onText: (text: string) => void, onEnd: () => void): () => void {
  const Recognizer = recognitionClass();
  if (!Recognizer) {
    onEnd();
    return () => undefined;
  }
  const recognition = new Recognizer();
  recognition.lang = navigator.language || 'en-US';
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;
  recognition.onresult = (event) => {
    const text = event.results[0]?.[0]?.transcript;
    if (text) onText(text);
  };
  recognition.onerror = onEnd;
  recognition.onend = onEnd;
  recognition.start();
  return () => recognition.abort();
}
