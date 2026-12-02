'use client';

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { Accent, SpeechRate } from '@/data/phoneticsData';
import { useSpeech, type AudioSourceKind } from '@/hooks/useSpeech';

const ACCENT_STORAGE_KEY = 'pf_preferred_accent';
const RATE_STORAGE_KEY = 'pf_preferred_rate';

interface PhoneticsContextValue {
  accent: Accent;
  setAccent: (accent: Accent) => void;
  rate: SpeechRate;
  setRate: (rate: SpeechRate) => void;
  toggleRate: () => void;
  isHeaderHidden: boolean;
  showHeader: () => void;
  speak: (
    text: string,
    options?: { accent?: Accent; rate?: SpeechRate; id?: string; audioUrl?: string }
  ) => void;
  stopSpeech: () => void;
  isSpeaking: boolean;
  activeSpeechId: string | null;
  isSpeechSupported: boolean;
  audioSource: AudioSourceKind;
  selectedVoiceName: string;
  isProfileReady: boolean;
  isDbSynced: boolean;
}

const PhoneticsContext = createContext<PhoneticsContextValue | null>(null);

export function PhoneticsProvider({ children }: { children: React.ReactNode }) {
  const [accent, setAccentState] = useState<Accent>('RP');
  const [rate, setRateState] = useState<SpeechRate>(1.0);
  const [isHeaderHidden, setIsHeaderHidden] = useState(false);
  const [isProfileReady, setIsProfileReady] = useState(false);
  const [isDbSynced, setIsDbSynced] = useState(false);

  const lastScrollYRef = useRef(0);
  const tickingRef = useRef(false);
  const userTouchedAccentRef = useRef(false);
  const userTouchedRateRef = useRef(false);

  const speech = useSpeech(accent, rate);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    let cancelled = false;

    async function hydrateProfile() {
      await Promise.resolve();
      if (cancelled) return;

      try {
        const savedAccent = window.localStorage.getItem(ACCENT_STORAGE_KEY);
        if (!userTouchedAccentRef.current && (savedAccent === 'RP' || savedAccent === 'GA')) {
          setAccentState(savedAccent);
        }
        const savedRate = window.localStorage.getItem(RATE_STORAGE_KEY);
        if (!userTouchedRateRef.current) {
          if (savedRate === '0.7') {
            setRateState(0.7);
          } else if (savedRate === '1.0') {
            setRateState(1.0);
          }
        }
      } catch {
        // Ignore storage access errors
      }

      try {
        const res = await fetch('/api/profile', { cache: 'no-store' });
        if (!res.ok) return;
        const data = (await res.json()) as {
          ok?: boolean;
          profile?: { preferredAccent?: Accent; preferredRate?: number };
        };
        if (cancelled || !data.ok || !data.profile) return;

        if (
          !userTouchedAccentRef.current &&
          (data.profile.preferredAccent === 'RP' || data.profile.preferredAccent === 'GA')
        ) {
          setAccentState(data.profile.preferredAccent);
          try {
            window.localStorage.setItem(ACCENT_STORAGE_KEY, data.profile.preferredAccent);
          } catch {
            // Ignore storage errors
          }
        }

        if (
          !userTouchedRateRef.current &&
          (data.profile.preferredRate === 0.7 || data.profile.preferredRate === 1.0)
        ) {
          setRateState(data.profile.preferredRate);
          try {
            window.localStorage.setItem(
              RATE_STORAGE_KEY,
              data.profile.preferredRate === 0.7 ? '0.7' : '1.0'
            );
          } catch {
            // Ignore storage errors
          }
        }

        setIsDbSynced(true);
      } catch {
        // Offline or database unavailable; continue with local state
      } finally {
        if (!cancelled) {
          setIsProfileReady(true);
        }
      }
    }

    hydrateProfile();
    return () => {
      cancelled = true;
    };
  }, []);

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

  const syncProfilePatch = useCallback(
    (payload: { preferredAccent?: Accent; preferredRate?: SpeechRate }) => {
      fetch('/api/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
        .then((res) => {
          if (res.ok) setIsDbSynced(true);
        })
        .catch(() => {
          // Offline resilience: localStorage already updated
        });
    },
    []
  );

  const setAccent = useCallback(
    (nextAccent: Accent) => {
      userTouchedAccentRef.current = true;
      setAccentState(nextAccent);
      try {
        window.localStorage.setItem(ACCENT_STORAGE_KEY, nextAccent);
      } catch {
        // Ignore storage errors
      }
      syncProfilePatch({ preferredAccent: nextAccent });
    },
    [syncProfilePatch]
  );

  const setRate = useCallback(
    (nextRate: SpeechRate) => {
      userTouchedRateRef.current = true;
      setRateState(nextRate);
      try {
        window.localStorage.setItem(RATE_STORAGE_KEY, nextRate === 0.7 ? '0.7' : '1.0');
      } catch {
        // Ignore storage errors
      }
      syncProfilePatch({ preferredRate: nextRate });
    },
    [syncProfilePatch]
  );

  const showHeader = () => setIsHeaderHidden(false);

  const toggleRate = useCallback(() => {
    setRate(rate === 1.0 ? 0.7 : 1.0);
  }, [rate, setRate]);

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
        isProfileReady,
        isDbSynced,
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
