import { LANGUAGES } from '../data/languages';
import type { LanguageCode } from '../types/welfare';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

export function isSpeechRecognitionSupported(): boolean {
  return Boolean(getSpeechRecognitionCtor());
}

export function isSpeechSynthesisSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function startVoiceRecognition(
  language: LanguageCode,
  callbacks: {
    onInterim: (text: string) => void;
    onFinal: (text: string) => void;
    onError: (reason: string) => void;
    onEnd: () => void;
  }
): () => void {
  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) {
    callbacks.onError('Voice input is not supported in this browser. You can type or tap a sample prompt.');
    callbacks.onEnd();
    return () => undefined;
  }

  const recognition = new Ctor();
  recognition.lang = LANGUAGES[language].bcp47;
  recognition.continuous = false;
  recognition.interimResults = true;

  let finalTranscript = '';

  recognition.onresult = (event) => {
    let interim = '';
    for (let i = 0; i < event.results.length; i++) {
      const result = event.results[i];
      const transcript = result[0]?.transcript || '';
      if (result.isFinal) {
        finalTranscript += `${transcript} `;
      } else {
        interim += transcript;
      }
    }
    callbacks.onInterim((finalTranscript + interim).trim());
  };

  recognition.onerror = (event) => {
    const code = event.error;
    if (code === 'not-allowed' || code === 'service-not-allowed') {
      callbacks.onError('Microphone permission denied. Please allow mic access or type below.');
    } else if (code === 'no-speech') {
      callbacks.onError('No speech detected. Tap the mic and try speaking closer.');
    } else {
      callbacks.onError(`Voice recognition issue (${code}). You can type or try again.`);
    }
  };

  recognition.onend = () => {
    if (finalTranscript.trim()) {
      callbacks.onFinal(finalTranscript.trim());
    }
    callbacks.onEnd();
  };

  try {
    recognition.start();
  } catch {
    callbacks.onError('Could not start microphone.');
    callbacks.onEnd();
  }

  return () => {
    try {
      recognition.stop();
    } catch {
      // ignore stop errors
    }
  };
}

export function stopSpeaking(): void {
  if (!isSpeechSynthesisSupported()) return;
  window.speechSynthesis.cancel();
}

export function speakText(
  text: string,
  language: LanguageCode,
  onStateChange?: (speaking: boolean) => void
): void {
  if (!isSpeechSynthesisSupported() || !text.trim()) {
    onStateChange?.(false);
    return;
  }

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  const targetLocale = LANGUAGES[language].bcp47;
  utterance.lang = targetLocale;
  utterance.rate = 0.96;

  const voices = window.speechSynthesis.getVoices();
  const langPrefix = targetLocale.split('-')[0];
  const matchedVoice =
    voices.find((v) => v.lang.toLowerCase() === targetLocale.toLowerCase()) ||
    voices.find((v) => v.lang.toLowerCase().startsWith(langPrefix)) ||
    voices.find((v) => v.lang.toLowerCase().includes('en-in'));

  if (matchedVoice) {
    utterance.voice = matchedVoice;
  }

  utterance.onstart = () => onStateChange?.(true);
  utterance.onend = () => onStateChange?.(false);
  utterance.onerror = () => onStateChange?.(false);

  window.speechSynthesis.speak(utterance);
}
