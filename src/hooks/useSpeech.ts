import { useState, useEffect, useRef, useCallback } from 'react';
import type { SupportedLanguage } from '../types/domain';

interface ISpeechRecognitionResult {
  0: { transcript: string };
}

interface ISpeechRecognitionEvent {
  results: {
    length: number;
    [index: number]: ISpeechRecognitionResult;
  };
}

interface ISpeechRecognition {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onstart: () => void;
  onend: () => void;
  onresult: (event: ISpeechRecognitionEvent) => void;
  onerror: (err: { error?: string }) => void;
  start: () => void;
  stop: () => void;
}

interface IWindow extends Window {
  SpeechRecognition?: new () => ISpeechRecognition;
  webkitSpeechRecognition?: new () => ISpeechRecognition;
}

function toSpeechLocale(lang: SupportedLanguage): string {
  if (lang === 'te') return 'te-IN';
  if (lang === 'hi') return 'hi-IN';
  return 'en-IN';
}

export function useSpeech() {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [hasRecognitionSupport, setHasRecognitionSupport] = useState(false);
  const [hasSynthesisSupport, setHasSynthesisSupport] = useState(false);
  const [speechError, setSpeechError] = useState<string | null>(null);

  const recognitionRef = useRef<ISpeechRecognition | null>(null);
  const synthesisRef = useRef<SpeechSynthesis | null>(null);

  useEffect(() => {
    const win = window as IWindow;
    const SpeechRecognitionCtor = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (typeof window !== 'undefined' && 'speechSynthesis' in window && window.speechSynthesis) {
      synthesisRef.current = window.speechSynthesis;
      setHasSynthesisSupport(true);
    }

    if (SpeechRecognitionCtor) {
      setHasRecognitionSupport(true);
      try {
        const rec = new SpeechRecognitionCtor();
        rec.continuous = false;
        rec.interimResults = true;
        rec.lang = 'te-IN';

        rec.onstart = () => {
          setSpeechError(null);
          setIsListening(true);
        };

        rec.onend = () => {
          setIsListening(false);
        };

        rec.onresult = (event: ISpeechRecognitionEvent) => {
          let combined = '';
          for (let i = 0; i < event.results.length; i += 1) {
            combined += event.results[i]?.[0]?.transcript ?? '';
          }
          setTranscript(combined.trim());
        };

        rec.onerror = (err) => {
          setIsListening(false);
          if (err?.error === 'not-allowed') {
            setSpeechError('MIC_PERMISSION_DENIED');
          } else {
            setSpeechError('SPEECH_FAILED');
          }
        };

        recognitionRef.current = rec;
      } catch {
        setHasRecognitionSupport(false);
      }
    }

    return () => {
      try {
        synthesisRef.current?.cancel();
        recognitionRef.current?.stop();
      } catch {
        // Ignore cleanup errors
      }
    };
  }, []);

  const startListening = useCallback((lang: SupportedLanguage = 'te') => {
    if (!recognitionRef.current) return;
    try {
      setSpeechError(null);
      setTranscript('');
      recognitionRef.current.lang = toSpeechLocale(lang);
      recognitionRef.current.start();
    } catch {
      setIsListening(false);
      setSpeechError('SPEECH_FAILED');
    }
  }, []);

  const stopListening = useCallback(() => {
    if (!recognitionRef.current) return;
    try {
      recognitionRef.current.stop();
    } catch {
      setIsListening(false);
    }
  }, []);

  const clearTranscript = useCallback(() => {
    setTranscript('');
  }, []);

  const speakText = useCallback((text: string, lang: SupportedLanguage = 'te') => {
    if (!synthesisRef.current || typeof SpeechSynthesisUtterance === 'undefined') return;

    synthesisRef.current.cancel();

    const cleanText = text
      .replace(/[*#_`~]/g, '')
      .replace(/\[[^\]]*\]\([^)]*\)/g, '')
      .trim();

    if (!cleanText) return;

    const locale = toSpeechLocale(lang);
    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.lang = locale;
    utterance.rate = 0.95;

    const voices = synthesisRef.current.getVoices?.() ?? [];
    const matchedVoice = voices.find((v) =>
      v.lang.toLowerCase().startsWith(lang)
    );
    if (matchedVoice) {
      utterance.voice = matchedVoice;
    }

    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);

    synthesisRef.current.speak(utterance);
  }, []);

  const stopSpeaking = useCallback(() => {
    if (!synthesisRef.current) return;
    synthesisRef.current.cancel();
    setIsSpeaking(false);
  }, []);

  return {
    isListening,
    transcript,
    setTranscript,
    clearTranscript,
    isSpeaking,
    hasRecognitionSupport,
    hasSynthesisSupport,
    speechError,
    startListening,
    stopListening,
    speakText,
    stopSpeaking,
  };
}
