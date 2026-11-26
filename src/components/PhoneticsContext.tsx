'use client';

import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import type { Accent, SpeechRate } from '@/data/phoneticsData';
import { useSpeech } from '@/hooks/useSpeech';

interface PhoneticsContextValue {
  accent: Accent;
  setAccent: (accent: Accent) => void;
  rate: SpeechRate;
  setRate: (rate: SpeechRate) => void;
  toggleRate: () => void;
  isHeaderHidden: boolean;
  showHeader: () => void;
  speak: (text: string, options?: { accent?: Accent; rate?: SpeechRate; id?: string; audioUrl?: string }) => void;
  stopSpeech: () => void;
  isSpeaking: boolean;
  activeSpeechId: string | null;
  isSpeechSupported: boolean;
  audioSource: 'phoneme' | 'studio' | 'browser';
  selectedVoiceName: string;
}

const PhoneticsContext = createContext<PhoneticsContextValue | null>(null);

export function PhoneticsProvider({ children }: { children: React.ReactNode }) {
  const [accent, setAccent] = useState<Accent>('RP');
  const [rate, setRate] = useState<SpeechRate>(1.0);
  const [isHeaderHidden, setIsHeaderHidden] = useState(false);
  const lastScrollYRef = useRef(0);
  const tickingRef = useRef(false);

  const speech = useSpeech(accent, rate);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    lastScrollYRef.current = Math.max(0, window.scrollY);

    const handleScroll = () => {
      if (tickingRef.current) return;
      tickingRef.current = true;

      window.requestAnimationFrame(() => {
        const currentY = Math.max(0, window.scrollY);
        const delta = currentY - lastScrollYRef.current;

        if (currentY <= 64) {
          setIsHeaderHidden(false);
          lastScrollYRef.current = currentY;
        } else if (delta > 8) {
          setIsHeaderHidden(true);
          lastScrollYRef.current = currentY;
        } else if (delta < -8) {
          setIsHeaderHidden(false);
          lastScrollYRef.current = currentY;
        }

        tickingRef.current = false;
      });
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const showHeader = () => setIsHeaderHidden(false);

  const toggleRate = () => {
    setRate((prev) => (prev === 1.0 ? 0.7 : 1.0));
  };

  return (
    <PhoneticsContext.Provider
      value={{
        accent,
        setAccent,
        rate,
        setRate,
        toggleRate,
        isHeaderHidden,
        showHeader,
        speak: speech.speak,
        stopSpeech: speech.stop,
        isSpeaking: speech.isSpeaking,
        activeSpeechId: speech.activeId,
        isSpeechSupported: speech.isSupported,
        audioSource: speech.audioSource,
        selectedVoiceName: speech.selectedVoiceName,
      }}
    >
      {children}
    </PhoneticsContext.Provider>
  );
}

export function usePhonetics() {
  const ctx = useContext(PhoneticsContext);
  if (!ctx) {
    throw new Error('usePhonetics must be used inside PhoneticsProvider');
  }
  return ctx;
}
