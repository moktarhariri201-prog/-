'use client';

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { Accent, SpeechRate } from '@/data/phoneticsData';
import { CUSTOM_WORD_AUDIO_MANIFEST } from '@/data/customAudioManifest';

export type AudioSourceKind = 'phoneme' | 'custom' | 'studio' | 'browser';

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

type CustomAudioBucket = Record<string, Partial<Record<'RP' | 'GA' | 'SHARED', string>>>;

interface CustomAudioRegistry {
  words: CustomAudioBucket;
  phonemes: CustomAudioBucket;
}

const audioLookupCache = new Map<string, Promise<CachedWordAudio>>();
let customRegistryPromise: Promise<CustomAudioRegistry> | null = null;
let customRegistryCache: CustomAudioRegistry | null = null;

async function fetchCustomAudioRegistry(): Promise<CustomAudioRegistry> {
  if (customRegistryCache) return customRegistryCache;
  if (customRegistryPromise) return customRegistryPromise;

  customRegistryPromise = (async (): Promise<CustomAudioRegistry> => {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 2500);
      const res = await fetch('/api/audio-assets', {
        cache: 'no-store',
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (!res.ok) {
        return { words: {}, phonemes: {} };
      }

      const data = (await res.json()) as {
        ok?: boolean;
        words?: CustomAudioBucket;
        phonemes?: CustomAudioBucket;
      };

      const registry: CustomAudioRegistry = {
        words: data.words ?? {},
        phonemes: data.phonemes ?? {},
      };
      customRegistryCache = registry;
      return registry;
    } catch {
      return { words: {}, phonemes: {} };
    }
  })();

  return customRegistryPromise;
}

function resolveCustomWordUrl(
  wordKey: string,
  accent: Accent,
  registry: CustomAudioRegistry | null
): string | undefined {
  const fromDb = registry?.words[wordKey];
  if (fromDb) {
    const url = accent === 'RP' ? fromDb.RP ?? fromDb.SHARED : fromDb.GA ?? fromDb.SHARED;
    if (url) return url;
  }

  const fromManifest = CUSTOM_WORD_AUDIO_MANIFEST[wordKey];
  if (fromManifest) {
    return accent === 'RP' ? fromManifest.RP : fromManifest.GA;
  }

  return undefined;
}

function resolveCustomPhonemeUrl(
  fallbackUrl: string,
  accent: Accent,
  registry: CustomAudioRegistry | null
): string {
  if (!registry) return fallbackUrl;
  const baseName = fallbackUrl.split('/').pop()?.replace(/\.[^.]+$/, '').toLowerCase();
  if (!baseName) return fallbackUrl;

  const entry = registry.phonemes[baseName];
  if (!entry) return fallbackUrl;

  return (accent === 'RP' ? entry.RP : entry.GA) ?? entry.SHARED ?? fallbackUrl;
}

function normalizeSpokenWord(raw: string, accent: Accent): string {
  let cleaned = raw.trim();
  if (cleaned.includes('/')) {
    const parts = cleaned
      .split('/')
      .map((p) => p.trim())
      .filter(Boolean);
    if (parts.length >= 2) {
      cleaned = accent === 'RP' ? parts[0] : parts[1];
    }
  }
  cleaned = cleaned.replace(/\([^)]*\)/g, '').trim();
  return cleaned;
}

function classifyAudioUrl(
  rawUrl: string
): { kind: 'rp' | 'ga' | 'neutral' | 'other'; url: string } | null {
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
  const [audioSource, setAudioSource] = useState<AudioSourceKind>('phoneme');

  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const requestSeqRef = useRef(0);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    // Pre-warm custom audio registry in the background without blocking first paint
    fetchCustomAudioRegistry().catch(() => {});
  }, []);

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

  const playAudioUrl = useCallback(
    async (
      url: string,
      rate: SpeechRate,
      speechId: string,
      source: Exclude<AudioSourceKind, 'browser'>,
      seq: number,
      onFallback: () => void
    ): Promise<boolean> => {
      if (typeof window === 'undefined' || !('Audio' in window)) return false;

      try {
        const audio = new Audio(url);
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
            onFallback();
          }
        };

        audioRef.current = audio;
        setAudioSource(source);
        await audio.play();
        return true;
      } catch {
        if (requestSeqRef.current === seq) {
          audioRef.current = null;
        }
        return false;
      }
    },
    []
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

      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }

      setIsSpeaking(true);
      setActiveId(speechId);

      // 0. Isolated phoneme audio (local WAV or Neon custom override)
      if (options?.audioUrl) {
        const phonemeUrl = resolveCustomPhonemeUrl(
          options.audioUrl,
          accent,
          customRegistryCache
        );
        const started = await playAudioUrl(
          phonemeUrl,
          rate,
          speechId,
          'phoneme',
          seq,
          () => speakWithBrowserTts(cleanText, accent, rate, speechId, seq)
        );
        if (started || requestSeqRef.current !== seq) return;
      }

      // Single-word triple-tier playback:
      // 1) Custom studio recording (local manifest / Neon custom_audio_assets)
      // 2) Free Dictionary API
      // 3) Browser Web Speech API
      const isSingleWord = /^[a-zA-Z'-]+$/.test(cleanText);
      if (isSingleWord && 'Audio' in window) {
        const wordKey = cleanText.toLowerCase();
        const immediateCustomUrl = resolveCustomWordUrl(wordKey, accent, customRegistryCache);
        const registry = immediateCustomUrl ? customRegistryCache : await fetchCustomAudioRegistry();
        if (requestSeqRef.current !== seq) return;

        const customUrl = immediateCustomUrl ?? resolveCustomWordUrl(wordKey, accent, registry);
        if (customUrl) {
          const started = await playAudioUrl(customUrl, rate, speechId, 'custom', seq, () => {
            speakWithBrowserTts(cleanText, accent, rate, speechId, seq);
          });
          if (started || requestSeqRef.current !== seq) return;
        }

        const audioMap = await fetchDictionaryAudio(cleanText);
        if (requestSeqRef.current !== seq) return;

        const dictUrl =
          accent === 'RP'
            ? audioMap.rp ?? audioMap.neutral
            : audioMap.ga ?? audioMap.neutral;

        if (dictUrl) {
          const started = await playAudioUrl(dictUrl, rate, speechId, 'studio', seq, () => {
            speakWithBrowserTts(cleanText, accent, rate, speechId, seq);
          });
          if (started || requestSeqRef.current !== seq) return;
        }
      }

      speakWithBrowserTts(cleanText, accent, rate, speechId, seq);
    },
    [defaultAccent, defaultRate, playAudioUrl, speakWithBrowserTts]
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
        ? `Phoneme Studio (${defaultAccent === 'RP' ? 'UK RP' : 'US GA'})`
        : audioSource === 'custom'
          ? `Custom RP Studio (${defaultAccent === 'RP' ? 'UK RP' : 'US GA'})`
          : audioSource === 'studio'
            ? `Dictionary Studio (${defaultAccent === 'RP' ? 'UK RP' : 'US GA'})`
            : defaultAccent === 'RP'
              ? selectedRpVoice?.name ?? 'en-GB (System Fallback)'
              : selectedGaVoice?.name ?? 'en-US (System Fallback)',
  };
}
