'use client';

import React, { createContext, useContext, useState } from 'react';
import type { Accent, SpeechRate } from '@/data/phoneticsData';
import { useSpeech } from '@/hooks/useSpeech';

interface PhoneticsContextValue {
  accent: Accent;
  setAccent: (accent: Accent) => void;
  rate: SpeechRate;
  setRate: (rate: SpeechRate) => void;
  toggleRate: () => void;
  speak: (text: string, options?: { accent?: Accent; rate?: SpeechRate; id?: string }) => void;
  stopSpeech: () => void;
  isSpeaking: boolean;
  activeSpeechId: string | null;
  isSpeechSupported: boolean;
  selectedVoiceName: string;
}

const PhoneticsContext = createContext<PhoneticsContextValue | null>(null);

export function PhoneticsProvider({ children }: { children: React.ReactNode }) {
  const [accent, setAccent] = useState<Accent>('RP');
  const [rate, setRate] = useState<SpeechRate>(1.0);

  const speech = useSpeech(accent, rate);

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
        speak: speech.speak,
        stopSpeech: speech.stop,
        isSpeaking: speech.isSpeaking,
        activeSpeechId: speech.activeId,
        isSpeechSupported: speech.isSupported,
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
