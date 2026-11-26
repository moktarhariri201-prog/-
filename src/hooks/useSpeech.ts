'use client';

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { Accent, SpeechRate } from '@/data/phoneticsData';

interface SpeakOptions {
  accent?: Accent;
  rate?: SpeechRate;
  id?: string;
  audioUrl?: string;
}

interface CachedWordAudio {
  rp?: string;
  ga?: string;
  neutral?: string;
}

interface DictionaryPhoneticEntry {
  text?: string;
  audio?: string;
}

interface DictionaryApiEntry {
  phonetics?: DictionaryPhoneticEntry[];
}

const audioLookupCache = new Map<string, Promise<CachedWordAudio>>();

function normalizeSpokenWord(raw: string, accent: Accent): string {
  let cleaned = raw.trim();
  if (cleaned.includes('/')) {
    const parts = cleaned.split('/').map((p) => p.trim()).filter(Boolean);
    if (parts.length >= 2) {
      cleaned = accent === 'RP' ? parts[0] : parts[1];
    }
  }
  cleaned = cleaned.replace(/\([^)]*\)/g, '').trim();
  return cleaned;
}

function classifyAudioUrl(rawUrl: string): { kind: 'rp' | 'ga' | 'neutral' | 'other'; url: string } | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  const url = trimmed.startsWith('//') ? `https:${trimmed}` : trimmed;
  const lower = url.toLowerCase();

  if (/(?:^|[-_/])(gb|uk)(?:[-_.]|$)/.test(lower)) {
    return { kind: 'rp', url };
  }
  if (/(?:^|[-_/])us(?:[-_.]|$)/.test(lower)) {
    return { kind: 'ga', url };
  }
  if (/(?:^|[-_/])(au|ca|in|nz|ie|za)(?:[-_.]|$)/.test(lower)) {
    return { kind: 'other', url };
  }
  return { kind: 'neutral', url };
}

async function fetchDictionaryAudio(word: string): Promise<CachedWordAudio> {
  const key = word.toLowerCase();
  const existing = audioLookupCache.get(key);
  if (existing) return existing;

  const lookupPromise = (async (): Promise<CachedWordAudio> => {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3500);

      const response = await fetch(
        `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(key)}`,
        { signal: controller.signal }
      );
      clearTimeout(timeoutId);

      if (!response.ok) {
        return {};
      }

      const data = (await response.json()) as DictionaryApiEntry[];
      if (!Array.isArray(data)) return {};

      const result: CachedWordAudio = {};
      for (const entry of data) {
        if (!Array.isArray(entry.phonetics)) continue;
        for (const p of entry.phonetics) {
          if (!p.audio) continue;
          const classified = classifyAudioUrl(p.audio);
          if (!classified) continue;

          if (classified.kind === 'rp' && !result.rp) {
            result.rp = classified.url;
          } else if (classified.kind === 'ga' && !result.ga) {
            result.ga = classified.url;
          } else if (classified.kind === 'neutral' && !result.neutral) {
            result.neutral = classified.url;
          }
        }
      }
      return result;
    } catch {
      return {};
    }
  })();

  audioLookupCache.set(key, lookupPromise);
  return lookupPromise;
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

  const anyEnglish = voices.filter((v) => v.lang.toLowerCase().startsWith('en'));
  if (anyEnglish.length > 0) {
    return anyEnglish[0];
  }

  return voices[0];
}

const emptySubscribe = () => () => {};
const getSpeechSupported = () =>
  typeof window !== 'undefined' && ('Audio' in window || 'speechSynthesis' in window);
const getSynthSupported = () =>
  typeof window !== 'undefined' && 'speechSynthesis' in window;

export function useSpeech(defaultAccent: Accent = 'RP', defaultRate: SpeechRate = 1.0) {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const isSupported = useSyncExternalStore(emptySubscribe, getSpeechSupported, () => false);
  const isSynthSupported = useSyncExternalStore(emptySubscribe, getSynthSupported, () => false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [audioSource, setAudioSource] = useState<'phoneme' | 'studio' | 'browser'>('phoneme');

  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const requestSeqRef = useRef(0);

  useEffect(() => {
    if (!isSynthSupported) {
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
  }, [isSynthSupported]);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  const stop = useCallback(() => {
    requestSeqRef.current += 1;

    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }

    utteranceRef.current = null;
    setIsSpeaking(false);
    setActiveId(null);
  }, []);

  const speakWithBrowserTts = useCallback(
    (text: string, accent: Accent, rate: SpeechRate, speechId: string, seq: number) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        if (requestSeqRef.current === seq) {
          setIsSpeaking(false);
          setActiveId(null);
        }
        return;
      }

      if (requestSeqRef.current !== seq) return;

      const synth = window.speechSynthesis;
      synth.cancel();

      const utterance = new SpeechSynthesisUtterance(text);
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
        if (requestSeqRef.current === seq) {
          setAudioSource('browser');
          setIsSpeaking(true);
          setActiveId(speechId);
        }
      };

      utterance.onend = () => {
        if (requestSeqRef.current === seq) {
          setIsSpeaking(false);
          setActiveId(null);
          utteranceRef.current = null;
        }
      };

      utterance.onerror = () => {
        if (requestSeqRef.current === seq) {
          setIsSpeaking(false);
          setActiveId(null);
          utteranceRef.current = null;
        }
      };

      utteranceRef.current = utterance;
      setAudioSource('browser');
      setIsSpeaking(true);
      setActiveId(speechId);
      synth.speak(utterance);
    },
    [voices]
  );

  const speak = useCallback(
    async (rawText: string, options?: SpeakOptions) => {
      if (typeof window === 'undefined') return;

      const accent = options?.accent ?? defaultAccent;
      const rate = options?.rate ?? defaultRate;
      const cleanText = normalizeSpokenWord(rawText, accent);
      if (!cleanText) return;

      const speechId = options?.id ?? cleanText;
      const seq = requestSeqRef.current + 1;
      requestSeqRef.current = seq;

      // Stop any active audio or speech synthesis
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }

      setIsSpeaking(true);
      setActiveId(speechId);

      // Direct local phoneme WAV playback when an audioUrl is supplied
      if (options?.audioUrl && 'Audio' in window) {
        try {
          const localAudio = new Audio(options.audioUrl);
          localAudio.playbackRate = rate;
          if ('preservesPitch' in localAudio) {
            localAudio.preservesPitch = true;
          }

          localAudio.onended = () => {
            if (requestSeqRef.current === seq) {
              setIsSpeaking(false);
              setActiveId(null);
              audioRef.current = null;
            }
          };

          localAudio.onerror = () => {
            if (requestSeqRef.current === seq) {
              audioRef.current = null;
              speakWithBrowserTts(cleanText, accent, rate, speechId, seq);
            }
          };

          audioRef.current = localAudio;
          setAudioSource('phoneme');
          await localAudio.play();
          return;
        } catch {
          if (requestSeqRef.current !== seq) return;
          audioRef.current = null;
        }
      }

      // Single-word lookup via Free Dictionary API (human studio RP/GA MP3 recordings)
      const isSingleWord = /^[a-zA-Z'-]+$/.test(cleanText);
      if (isSingleWord && 'Audio' in window) {
        const audioMap = await fetchDictionaryAudio(cleanText);
        if (requestSeqRef.current !== seq) return;

        const targetUrl =
          accent === 'RP'
            ? audioMap.rp ?? audioMap.neutral
            : audioMap.ga ?? audioMap.neutral;

        if (targetUrl) {
          try {
            const audio = new Audio(targetUrl);
            audio.playbackRate = rate;
            if ('preservesPitch' in audio) {
              audio.preservesPitch = true;
            }

            audio.onended = () => {
              if (requestSeqRef.current === seq) {
                setIsSpeaking(false);
                setActiveId(null);
                audioRef.current = null;
              }
            };

            audio.onerror = () => {
              if (requestSeqRef.current === seq) {
                audioRef.current = null;
                speakWithBrowserTts(cleanText, accent, rate, speechId, seq);
              }
            };

            audioRef.current = audio;
            setAudioSource('studio');
            await audio.play();
            return;
          } catch {
            if (requestSeqRef.current !== seq) return;
            audioRef.current = null;
          }
        }
      }

      speakWithBrowserTts(cleanText, accent, rate, speechId, seq);
    },
    [defaultAccent, defaultRate, speakWithBrowserTts]
  );

  const selectedRpVoice = pickBestVoice(voices, 'RP');
  const selectedGaVoice = pickBestVoice(voices, 'GA');

  return {
    speak,
    stop,
    isSpeaking,
    activeId,
    isSupported,
    audioSource,
    voicesCount: voices.length,
    selectedVoiceName:
      audioSource === 'phoneme'
        ? `Phoneme WAV (${defaultAccent === 'RP' ? 'UK RP' : 'US GA'})`
        : audioSource === 'studio'
          ? `Dictionary Studio (${defaultAccent === 'RP' ? 'UK RP' : 'US GA'})`
          : defaultAccent === 'RP'
            ? selectedRpVoice?.name ?? 'en-GB (System Fallback)'
            : selectedGaVoice?.name ?? 'en-US (System Fallback)',
  };
}
