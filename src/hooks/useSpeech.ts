'use client';

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { Accent, SpeechRate } from '@/data/phoneticsData';

interface SpeakOptions {
  accent?: Accent;
  rate?: SpeechRate;
  id?: string;
}

function pickBestVoice(voices: SpeechSynthesisVoice[], accent: Accent): SpeechSynthesisVoice | null {
  if (!voices.length) return null;

  const targetLang = accent === 'RP' ? 'en-gb' : 'en-us';
  const altPrefix = accent === 'RP' ? 'en_gb' : 'en_us';

  const preferredKeywords =
    accent === 'RP'
      ? ['daniel', 'libby', 'ryan', 'sonia', 'hazel', 'george', 'serena', 'google uk english', 'british']
      : ['samantha', 'aria', 'guy', 'jenny', 'david', 'zira', 'mark', 'google us english', 'american'];

  const exactMatches = voices.filter((v) => {
    const lang = v.lang.toLowerCase();
    return lang === targetLang || lang === altPrefix || lang.startsWith(`${targetLang}-`);
  });

  if (exactMatches.length > 0) {
    for (const keyword of preferredKeywords) {
      const match = exactMatches.find((v) => v.name.toLowerCase().includes(keyword));
      if (match) return match;
    }
    const localMatch = exactMatches.find((v) => v.localService);
    return localMatch ?? exactMatches[0];
  }

  // Fallback to any English voice if exact region is absent on the host OS
  const anyEnglish = voices.filter((v) => v.lang.toLowerCase().startsWith('en'));
  if (anyEnglish.length > 0) {
    return anyEnglish[0];
  }

  return voices[0];
}

const emptySubscribe = () => () => {};
const getSpeechSupported = () =>
  typeof window !== 'undefined' && 'speechSynthesis' in window;

export function useSpeech(defaultAccent: Accent = 'RP', defaultRate: SpeechRate = 1.0) {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const isSupported = useSyncExternalStore(emptySubscribe, getSpeechSupported, () => false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);

  useEffect(() => {
    if (!isSupported) {
      return;
    }

    const synth = window.speechSynthesis;

    const loadVoices = () => {
      const available = synth.getVoices();
      if (available.length > 0) {
        setVoices(available);
      }
    };

    loadVoices();
    synth.addEventListener('voiceschanged', loadVoices);

    return () => {
      synth.removeEventListener('voiceschanged', loadVoices);
      synth.cancel();
    };
  }, [isSupported]);

  const stop = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    utteranceRef.current = null;
    setIsSpeaking(false);
    setActiveId(null);
  }, []);

  const speak = useCallback(
    (text: string, options?: SpeakOptions) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        return;
      }

      const cleanText = text.trim();
      if (!cleanText) return;

      const synth = window.speechSynthesis;
      synth.cancel();

      const accent = options?.accent ?? defaultAccent;
      const rate = options?.rate ?? defaultRate;
      const speechId = options?.id ?? cleanText;

      const utterance = new SpeechSynthesisUtterance(cleanText);
      const currentVoices = voices.length > 0 ? voices : synth.getVoices();
      const chosenVoice = pickBestVoice(currentVoices, accent);

      if (chosenVoice) {
        utterance.voice = chosenVoice;
        utterance.lang = chosenVoice.lang;
      } else {
        utterance.lang = accent === 'RP' ? 'en-GB' : 'en-US';
      }

      utterance.rate = rate;
      utterance.pitch = 1.0;

      utterance.onstart = () => {
        setIsSpeaking(true);
        setActiveId(speechId);
      };

      utterance.onend = () => {
        setIsSpeaking(false);
        setActiveId(null);
        utteranceRef.current = null;
      };

      utterance.onerror = () => {
        setIsSpeaking(false);
        setActiveId(null);
        utteranceRef.current = null;
      };

      utteranceRef.current = utterance;
      setIsSpeaking(true);
      setActiveId(speechId);
      synth.speak(utterance);
    },
    [defaultAccent, defaultRate, voices]
  );

  const selectedRpVoice = pickBestVoice(voices, 'RP');
  const selectedGaVoice = pickBestVoice(voices, 'GA');

  return {
    speak,
    stop,
    isSpeaking,
    activeId,
    isSupported,
    voicesCount: voices.length,
    selectedVoiceName:
      defaultAccent === 'RP'
        ? selectedRpVoice?.name ?? 'en-GB (System Default)'
        : selectedGaVoice?.name ?? 'en-US (System Default)',
  };
}
