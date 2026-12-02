'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Ear,
  Flame,
  RotateCcw,
  Sparkles,
  Volume2,
  XCircle,
} from 'lucide-react';
import {
  CONSONANTS,
  MANNERS_OF_ARTICULATION,
  MINIMAL_PAIRS,
  PLACES_OF_ARTICULATION,
  type ConsonantPhoneme,
  type MannerOfArticulation,
  type MinimalPair,
  type PlaceOfArticulation,
  type Voicing,
} from '@/data/phoneticsData';
import { usePhonetics } from '@/components/PhoneticsContext';
import { AudioButton } from '@/components/AudioButton';

type QuizMode = 'articulatory' | 'minimal-pairs';
type ArticulatoryQuestionKind = 'symbol-to-features' | 'features-to-symbol';

interface ArticulatoryQuestion {
  kind: ArticulatoryQuestionKind;
  target: ConsonantPhoneme;
  options: ConsonantPhoneme[];
}

interface MinimalPairQuestion {
  pair: MinimalPair;
  targetSide: 'A' | 'B';
}

interface MistakeRecord {
  id: string;
  dbId?: number;
  mode: QuizMode;
  prompt: string;
  userAnswer: string;
  correctAnswer: string;
  explanation: string;
  audioWord?: string;
  accent?: 'RP' | 'GA';
  isResolved?: boolean;
}

const QUIZ_STORAGE_KEY = 'pf_quiz_state';

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildArticulatoryQuestion(
  preferredKind?: ArticulatoryQuestionKind
): ArticulatoryQuestion {
  const target = CONSONANTS[Math.floor(Math.random() * CONSONANTS.length)];
  const kind: ArticulatoryQuestionKind =
    preferredKind ?? (Math.random() < 0.55 ? 'symbol-to-features' : 'features-to-symbol');

  // Build plausible distractors sharing manner or place when possible
  const related = CONSONANTS.filter(
    (c) => c.id !== target.id && (c.manner === target.manner || c.place === target.place)
  );
  const others = CONSONANTS.filter(
    (c) => c.id !== target.id && c.manner !== target.manner && c.place !== target.place
  );
  const distractors = [...shuffleArray(related), ...shuffleArray(others)].slice(0, 3);
  const options = shuffleArray([target, ...distractors]);

  return { kind, target, options };
}

function buildMinimalPairQuestion(prevPairId?: string): MinimalPairQuestion {
  const pool =
    MINIMAL_PAIRS.length > 1 && prevPairId
      ? MINIMAL_PAIRS.filter((p) => p.id !== prevPairId)
      : MINIMAL_PAIRS;
  const pair = pool[Math.floor(Math.random() * pool.length)];
  const targetSide: 'A' | 'B' = Math.random() < 0.5 ? 'A' : 'B';
  return { pair, targetSide };
}

export function QuizLabModule() {
  const { accent, rate, speak, isProfileReady } = usePhonetics();
  const [mode, setMode] = useState<QuizMode>('articulatory');

  // Score tracker
  const [answeredCount, setAnsweredCount] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [mistakes, setMistakes] = useState<MistakeRecord[]>([]);

  // Mode A state
  const [artQ, setArtQ] = useState<ArticulatoryQuestion>(() => ({
    kind: 'symbol-to-features',
    target: CONSONANTS[10], // /s/ deterministic initial SSR state
    options: [CONSONANTS[10], CONSONANTS[11], CONSONANTS[6], CONSONANTS[8]],
  }));
  const [selectedVoicing, setSelectedVoicing] = useState<Voicing | null>(null);
  const [selectedPlace, setSelectedPlace] = useState<PlaceOfArticulation | null>(null);
  const [selectedManner, setSelectedManner] = useState<MannerOfArticulation | null>(null);
  const [selectedSymbolId, setSelectedSymbolId] = useState<string | null>(null);
  const [artSubmitted, setArtSubmitted] = useState(false);

  // Mode B state
  const [pairQ, setPairQ] = useState<MinimalPairQuestion>(() => ({
    pair: MINIMAL_PAIRS[0],
    targetSide: 'A',
  }));
  const [pairPicked, setPairPicked] = useState<'A' | 'B' | null>(null);

  const accuracy = answeredCount > 0 ? Math.round((correctCount / answeredCount) * 100) : 0;
  const userInteractedRef = React.useRef(false);

  const saveLocalQuizState = useCallback(
    (next: {
      answeredCount: number;
      correctCount: number;
      streak: number;
      bestStreak: number;
      mistakes: MistakeRecord[];
    }) => {
      try {
        window.localStorage.setItem(QUIZ_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
    },
    []
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let cancelled = false;

    Promise.resolve().then(() => {
      if (cancelled) return;
      try {
        const raw = window.localStorage.getItem(QUIZ_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as {
            answeredCount?: number;
            correctCount?: number;
            streak?: number;
            bestStreak?: number;
            mistakes?: MistakeRecord[];
          };
          if (typeof parsed.answeredCount === 'number') setAnsweredCount(parsed.answeredCount);
          if (typeof parsed.correctCount === 'number') setCorrectCount(parsed.correctCount);
          if (typeof parsed.streak === 'number') setStreak(parsed.streak);
          if (typeof parsed.bestStreak === 'number') setBestStreak(parsed.bestStreak);
          if (Array.isArray(parsed.mistakes)) setMistakes(parsed.mistakes);
        }
      } catch {
        // Ignore storage errors
      }
    });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!isProfileReady) return;
    let cancelled = false;

    async function loadQuizState() {
      try {
        const res = await fetch('/api/quiz', { cache: 'no-store' });
        if (!res.ok) return;
        const data = (await res.json()) as {
          ok?: boolean;
          stats?: {
            answeredCount: number;
            correctCount: number;
            streak: number;
            bestStreak: number;
          };
          mistakes?: Array<{
            id: number;
            mode: QuizMode;
            prompt: string;
            userAnswer: string;
            correctAnswer: string;
            explanation: string;
            audioWord: string | null;
            accent: 'RP' | 'GA';
            isResolved: boolean;
          }>;
        };
        if (cancelled || userInteractedRef.current || !data.ok || !data.stats) return;

        const mappedMistakes: MistakeRecord[] = Array.isArray(data.mistakes)
          ? data.mistakes.map((m) => ({
              id: `db-${m.id}`,
              dbId: m.id,
              mode: m.mode,
              prompt: m.prompt,
              userAnswer: m.userAnswer,
              correctAnswer: m.correctAnswer,
              explanation: m.explanation,
              audioWord: m.audioWord ?? undefined,
              accent: m.accent,
              isResolved: m.isResolved,
            }))
          : [];

        setAnsweredCount(data.stats.answeredCount);
        setCorrectCount(data.stats.correctCount);
        setStreak(data.stats.streak);
        setBestStreak(data.stats.bestStreak);
        setMistakes(mappedMistakes);
        saveLocalQuizState({
          ...data.stats,
          mistakes: mappedMistakes,
        });
      } catch {
        // Offline resilience: keep local state
      }
    }

    loadQuizState();
    return () => {
      cancelled = true;
    };
  }, [isProfileReady, saveLocalQuizState]);

  const recordOutcome = useCallback(
    (isCorrect: boolean, mistake?: MistakeRecord) => {
      userInteractedRef.current = true;
      const nextAnswered = answeredCount + 1;
      const nextCorrect = correctCount + (isCorrect ? 1 : 0);
      const nextStreak = isCorrect ? streak + 1 : 0;
      const nextBestStreak = Math.max(bestStreak, nextStreak);
      const nextMistakes = !isCorrect && mistake ? [mistake, ...mistakes] : mistakes;

      setAnsweredCount(nextAnswered);
      setCorrectCount(nextCorrect);
      setStreak(nextStreak);
      setBestStreak(nextBestStreak);
      if (!isCorrect && mistake) {
        setMistakes(nextMistakes);
      }

      saveLocalQuizState({
        answeredCount: nextAnswered,
        correctCount: nextCorrect,
        streak: nextStreak,
        bestStreak: nextBestStreak,
        mistakes: nextMistakes,
      });

      fetch('/api/quiz', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          isCorrect,
          mistake: mistake
            ? {
                mode: mistake.mode,
                prompt: mistake.prompt,
                userAnswer: mistake.userAnswer,
                correctAnswer: mistake.correctAnswer,
                explanation: mistake.explanation,
                audioWord: mistake.audioWord,
                accent,
              }
            : undefined,
        }),
      })
        .then((res) => (res.ok ? res.json() : null))
        .then(
          (
            data: {
              ok?: boolean;
              mistake?: { id: number; isResolved: boolean } | null;
            } | null
          ) => {
            if (!data?.ok || !data.mistake || !mistake) return;
            const dbMistake = data.mistake;
            setMistakes((prev) =>
              prev.map((item) =>
                item.id === mistake.id
                  ? { ...item, dbId: dbMistake.id, isResolved: dbMistake.isResolved }
                  : item
              )
            );
          }
        )
        .catch(() => {
          // Offline resilience: local state already updated
        });
    },
    [accent, answeredCount, bestStreak, correctCount, mistakes, saveLocalQuizState, streak]
  );

  const nextArtQuestion = (kindOverride?: ArticulatoryQuestionKind) => {
    setArtQ(buildArticulatoryQuestion(kindOverride));
    setSelectedVoicing(null);
    setSelectedPlace(null);
    setSelectedManner(null);
    setSelectedSymbolId(null);
    setArtSubmitted(false);
  };

  const handleSubmitArtFeatures = () => {
    if (!selectedVoicing || !selectedPlace || !selectedManner || artSubmitted) return;
    setArtSubmitted(true);

    const isCorrect =
      selectedVoicing === artQ.target.voicing &&
      selectedPlace === artQ.target.place &&
      selectedManner === artQ.target.manner;

    recordOutcome(
      isCorrect,
      isCorrect
        ? undefined
        : {
            id: `art-${answeredCount}-${artQ.target.id}`,
            mode: 'articulatory',
            prompt: `Identify 3-term label for /${artQ.target.symbol}/`,
            userAnswer: `${selectedVoicing} ${selectedPlace} ${selectedManner}`,
            correctAnswer: artQ.target.label,
            explanation: `${artQ.target.articulation.articulators} ${artQ.target.articulation.airflow}`,
            audioWord: artQ.target.audioCueWord,
          }
    );
  };

  const handlePickArtSymbol = (optionId: string) => {
    if (artSubmitted) return;
    setSelectedSymbolId(optionId);
    setArtSubmitted(true);

    const chosen = artQ.options.find((o) => o.id === optionId);
    const isCorrect = optionId === artQ.target.id;

    recordOutcome(
      isCorrect,
      isCorrect
        ? undefined
        : {
            id: `art-sym-${answeredCount}-${artQ.target.id}`,
            mode: 'articulatory',
            prompt: `Pick symbol for: ${artQ.target.label}`,
            userAnswer: chosen ? `/${chosen.symbol}/ (${chosen.label})` : '—',
            correctAnswer: `/${artQ.target.symbol}/ (${artQ.target.label})`,
            explanation: artQ.target.articulation.articulators,
            audioWord: artQ.target.audioCueWord,
          }
    );
  };

  const targetItem = pairQ.targetSide === 'A' ? pairQ.pair.itemA : pairQ.pair.itemB;

  const playMinimalPairTarget = () => {
    speak(targetItem.word, { accent, rate, id: `quiz-pair-${pairQ.pair.id}-${pairQ.targetSide}` });
  };

  const handlePickMinimalPair = (choice: 'A' | 'B') => {
    if (pairPicked !== null) return;
    setPairPicked(choice);
    const isCorrect = choice === pairQ.targetSide;
    const chosenItem = choice === 'A' ? pairQ.pair.itemA : pairQ.pair.itemB;

    recordOutcome(
      isCorrect,
      isCorrect
        ? undefined
        : {
            id: `pair-${answeredCount}-${pairQ.pair.id}`,
            mode: 'minimal-pairs',
            prompt: `Minimal Pair (${pairQ.pair.contrastTitle})`,
            userAnswer: `${chosenItem.word} (${accent === 'RP' ? chosenItem.rp : chosenItem.ga})`,
            correctAnswer: `${targetItem.word} (${accent === 'RP' ? targetItem.rp : targetItem.ga})`,
            explanation: pairQ.pair.explanation,
            audioWord: targetItem.word,
          }
    );
  };

  const nextMinimalPair = (autoPlay = true) => {
    const next = buildMinimalPairQuestion(pairQ.pair.id);
    setPairQ(next);
    setPairPicked(null);
    if (autoPlay) {
      const nextWord = next.targetSide === 'A' ? next.pair.itemA.word : next.pair.itemB.word;
      speak(nextWord, { accent, rate, id: `quiz-pair-${next.pair.id}-${next.targetSide}` });
    }
  };

  const resetSessionStats = () => {
    userInteractedRef.current = true;
    setAnsweredCount(0);
    setCorrectCount(0);
    setStreak(0);
    setBestStreak(0);
    setMistakes([]);
    saveLocalQuizState({
      answeredCount: 0,
      correctCount: 0,
      streak: 0,
      bestStreak: 0,
      mistakes: [],
    });
    fetch('/api/quiz', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'reset' }),
    }).catch(() => {
      // Offline resilience
    });
  };

  const toggleMistakeResolved = (target: MistakeRecord) => {
    const nextResolved = !target.isResolved;
    setMistakes((prev) => {
      const updated = prev.map((item) =>
        item.id === target.id ? { ...item, isResolved: nextResolved } : item
      );
      saveLocalQuizState({
        answeredCount,
        correctCount,
        streak,
        bestStreak,
        mistakes: updated,
      });
      return updated;
    });

    if (target.dbId) {
      fetch('/api/quiz', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mistakeId: target.dbId, isResolved: nextResolved }),
      }).catch(() => {
        // Offline resilience
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Mode Switcher & Score Dashboard */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#e7e5e4] bg-[#f5f2eb] p-5 lg:col-span-7">
          <div>
            <h2 className="font-serif text-xl font-semibold text-[#1c1917]">
              Articulatory &amp; Minimal Pairs Quiz Lab
            </h2>
            <p className="mt-1 text-sm text-[#57534e]">
              Switch between theoretical articulatory feature drills and live ear-training minimal pairs in{' '}
              <strong className="font-medium text-[#1c1917]">{accent}</strong>.
            </p>
          </div>

          <div className="inline-flex w-full flex-wrap gap-1.5 rounded-xl border border-[#e7e5e4] bg-[#fbf9f5] p-1 sm:w-fit">
            <button
              type="button"
              onClick={() => setMode('articulatory')}
              className={`flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-all sm:flex-initial ${
                mode === 'articulatory'
                  ? 'bg-[#1c1917] text-[#fbf9f5]'
                  : 'text-[#57534e] hover:text-[#1c1917]'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Mode A: Articulatory ID</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('minimal-pairs')}
              className={`flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-all sm:flex-initial ${
                mode === 'minimal-pairs'
                  ? 'bg-[#b45309] text-[#fbf9f5]'
                  : 'text-[#57534e] hover:text-[#1c1917]'
              }`}
            >
              <Ear className="h-3.5 w-3.5" />
              <span>Mode B: Minimal Pairs Ear Training</span>
            </button>
          </div>
        </div>

        {/* Score Tracker Card */}
        <div className="grid grid-cols-3 gap-2.5 rounded-2xl border border-[#e7e5e4] bg-[#fbf9f5] p-4 lg:col-span-5">
          <div className="rounded-xl border border-[#e7e5e4] bg-[#f5f2eb]/70 p-3">
            <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-[#57534e]">
              <Award className="h-3 w-3 text-[#d97706]" />
              <span>Score</span>
            </div>
            <div className="mt-1 font-serif text-2xl font-semibold text-[#1c1917]">
              {correctCount}/{answeredCount}
            </div>
            <div className="text-[11px] text-[#57534e]">{accuracy}% accuracy</div>
          </div>

          <div className="rounded-xl border border-[#e7e5e4] bg-[#f5f2eb]/70 p-3">
            <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-[#57534e]">
              <Flame className="h-3 w-3 text-[#b45309]" />
              <span>Streak</span>
            </div>
            <div className="mt-1 font-serif text-2xl font-semibold text-[#b45309]">
              {streak}
            </div>
            <div className="text-[11px] text-[#57534e]">Best: {bestStreak}</div>
          </div>

          <div className="flex flex-col justify-between rounded-xl border border-[#e7e5e4] bg-[#f5f2eb]/70 p-3">
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#57534e]">
                Mistakes
              </div>
              <div className="mt-1 font-serif text-2xl font-semibold text-[#1c1917]">
                {mistakes.length}
              </div>
            </div>
            <button
              type="button"
              onClick={resetSessionStats}
              className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-[#57534e] hover:text-[#b45309]"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Reset</span>
            </button>
          </div>
        </div>
      </div>

      {/* MODE A: ARTICULATORY IDENTIFICATION */}
      {mode === 'articulatory' && (
        <div className="rounded-2xl border border-[#e7e5e4] bg-[#fbf9f5] p-5 shadow-xs sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e7e5e4] pb-4">
            <span className="rounded-full bg-[#f5f2eb] px-3 py-1 text-xs font-semibold text-[#57534e]">
              {artQ.kind === 'symbol-to-features'
                ? 'Task: Classify the Phoneme (Voicing · Place · Manner)'
                : 'Task: Match the 3-Term Articulatory Label to IPA'}
            </span>

            <div className="flex items-center gap-1.5 text-xs">
              <button
                type="button"
                onClick={() => nextArtQuestion('symbol-to-features')}
                className={`rounded-lg border px-2.5 py-1 font-medium ${
                  artQ.kind === 'symbol-to-features'
                    ? 'border-[#d97706] bg-[#d97706]/12 text-[#b45309]'
                    : 'border-[#e7e5e4] text-[#57534e]'
                }`}
              >
                Symbol → Features
              </button>
              <button
                type="button"
                onClick={() => nextArtQuestion('features-to-symbol')}
                className={`rounded-lg border px-2.5 py-1 font-medium ${
                  artQ.kind === 'features-to-symbol'
                    ? 'border-[#d97706] bg-[#d97706]/12 text-[#b45309]'
                    : 'border-[#e7e5e4] text-[#57534e]'
                }`}
              >
                Features → Symbol
              </button>
            </div>
          </div>

          {artQ.kind === 'symbol-to-features' ? (
            <div className="mt-6 space-y-6">
              <div className="flex flex-wrap items-center gap-4">
                <div className="flex h-24 w-24 items-center justify-center rounded-2xl border-2 border-[#d97706]/40 bg-[#f5f2eb]">
                  <span className="ipa-font text-5xl font-semibold text-[#b45309]">
                    /{artQ.target.symbol}/
                  </span>
                </div>
                <div>
                  <h3 className="font-serif text-xl font-semibold text-[#1c1917]">
                    Select Voicing, Place, and Manner of Articulation
                  </h3>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <AudioButton
                      text={artQ.target.audioCueWord}
                      audioUrl={artQ.target.audioFile}
                      speechId={`art-phoneme-${artQ.target.id}`}
                      label={`Hear /${artQ.target.symbol}/`}
                      variant="primary"
                      size="sm"
                    />
                    <AudioButton
                      text={artQ.target.audioCueWord}
                      speechId={`art-q-${artQ.target.id}`}
                      label={`Cue "${artQ.target.audioCueWord}"`}
                      size="sm"
                      showSpeedToggle
                    />
                  </div>
                </div>
              </div>

              {/* 3 Feature Groups */}
              <div className="space-y-4">
                <div>
                  <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#57534e]">
                    1. Voicing (Glottal State)
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {(['Voiceless', 'Voiced'] as Voicing[]).map((v) => {
                      const isChosen = selectedVoicing === v;
                      const isRight = artSubmitted && v === artQ.target.voicing;
                      const isWrong = artSubmitted && isChosen && v !== artQ.target.voicing;
                      return (
                        <button
                          key={v}
                          type="button"
                          disabled={artSubmitted}
                          onClick={() => setSelectedVoicing(v)}
                          className={`rounded-xl border px-4 py-2 text-xs font-semibold transition-all ${
                            isRight
                              ? 'border-emerald-500 bg-emerald-100 text-emerald-900'
                              : isWrong
                                ? 'border-rose-400 bg-rose-100 text-rose-900'
                                : isChosen
                                  ? 'border-[#1c1917] bg-[#1c1917] text-[#fbf9f5]'
                                  : 'border-[#e7e5e4] bg-[#f5f2eb] text-[#1c1917] hover:border-[#d97706]'
                          }`}
                        >
                          {v}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#57534e]">
                    2. Place of Articulation
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {PLACES_OF_ARTICULATION.map((place) => {
                      const isChosen = selectedPlace === place;
                      const isRight = artSubmitted && place === artQ.target.place;
                      const isWrong = artSubmitted && isChosen && place !== artQ.target.place;
                      return (
                        <button
                          key={place}
                          type="button"
                          disabled={artSubmitted}
                          onClick={() => setSelectedPlace(place)}
                          className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all ${
                            isRight
                              ? 'border-emerald-500 bg-emerald-100 text-emerald-900'
                              : isWrong
                                ? 'border-rose-400 bg-rose-100 text-rose-900'
                                : isChosen
                                  ? 'border-[#1c1917] bg-[#1c1917] text-[#fbf9f5]'
                                  : 'border-[#e7e5e4] bg-[#f5f2eb] text-[#1c1917] hover:border-[#d97706]'
                          }`}
                        >
                          {place}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#57534e]">
                    3. Manner of Articulation
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {MANNERS_OF_ARTICULATION.map((manner) => {
                      const isChosen = selectedManner === manner;
                      const isRight = artSubmitted && manner === artQ.target.manner;
                      const isWrong = artSubmitted && isChosen && manner !== artQ.target.manner;
                      return (
                        <button
                          key={manner}
                          type="button"
                          disabled={artSubmitted}
                          onClick={() => setSelectedManner(manner)}
                          className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all ${
                            isRight
                              ? 'border-emerald-500 bg-emerald-100 text-emerald-900'
                              : isWrong
                                ? 'border-rose-400 bg-rose-100 text-rose-900'
                                : isChosen
                                  ? 'border-[#1c1917] bg-[#1c1917] text-[#fbf9f5]'
                                  : 'border-[#e7e5e4] bg-[#f5f2eb] text-[#1c1917] hover:border-[#d97706]'
                          }`}
                        >
                          {manner}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                {!artSubmitted ? (
                  <button
                    type="button"
                    disabled={!selectedVoicing || !selectedPlace || !selectedManner}
                    onClick={handleSubmitArtFeatures}
                    className="rounded-xl bg-[#b45309] px-5 py-2.5 text-sm font-semibold text-[#fbf9f5] transition-colors hover:bg-[#92400e] disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    Submit Answer
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => nextArtQuestion()}
                    className="rounded-xl bg-[#1c1917] px-5 py-2.5 text-sm font-semibold text-[#fbf9f5] hover:bg-[#292524]"
                  >
                    Next Question →
                  </button>
                )}
              </div>
            </div>
          ) : (
            /* Features -> Symbol */
            <div className="mt-6 space-y-6">
              <div className="rounded-2xl border border-[#e7e5e4] bg-[#f5f2eb] p-5">
                <div className="text-xs font-semibold uppercase tracking-wider text-[#57534e]">
                  Articulatory Description
                </div>
                <h3 className="mt-1 font-serif text-2xl font-semibold text-[#1c1917]">
                  {artQ.target.label}
                </h3>
                {artQ.target.placeNote && (
                  <p className="mt-1 text-xs text-[#b45309]">Note: {artQ.target.placeNote}</p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {artQ.options.map((opt) => {
                  const isChosen = selectedSymbolId === opt.id;
                  const isRight = artSubmitted && opt.id === artQ.target.id;
                  const isWrong = artSubmitted && isChosen && opt.id !== artQ.target.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={artSubmitted}
                      onClick={() => handlePickArtSymbol(opt.id)}
                      className={`flex h-28 flex-col items-center justify-center rounded-2xl border-2 transition-all ${
                        isRight
                          ? 'border-emerald-500 bg-emerald-50 text-emerald-900'
                          : isWrong
                            ? 'border-rose-400 bg-rose-50 text-rose-900'
                            : 'border-[#e7e5e4] bg-[#f5f2eb]/70 text-[#1c1917] hover:border-[#d97706] hover:bg-[#fffbeb]'
                      }`}
                    >
                      <span className="ipa-font text-4xl font-semibold">/{opt.symbol}/</span>
                      {artSubmitted && (
                        <span className="mt-1.5 px-2 text-center text-[11px] text-[#57534e]">
                          {opt.label}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {artSubmitted && (
                <button
                  type="button"
                  onClick={() => nextArtQuestion()}
                  className="rounded-xl bg-[#1c1917] px-5 py-2.5 text-sm font-semibold text-[#fbf9f5] hover:bg-[#292524]"
                >
                  Next Question →
                </button>
              )}
            </div>
          )}

          {/* Mode A Feedback Card */}
          {artSubmitted && (
            <div className="mt-5 rounded-xl border border-[#e7e5e4] bg-[#f5f2eb] p-4 text-xs leading-relaxed text-[#57534e]">
              <strong className="text-[#1c1917]">
                /{artQ.target.symbol}/ — {artQ.target.label}:
              </strong>{' '}
              {artQ.target.articulation.vocalFolds} {artQ.target.articulation.articulators}
            </div>
          )}
        </div>
      )}

      {/* MODE B: MINIMAL PAIRS EAR TRAINING */}
      {mode === 'minimal-pairs' && (
        <div className="rounded-2xl border border-[#e7e5e4] bg-[#fbf9f5] p-5 shadow-xs sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e7e5e4] pb-4">
            <div>
              <span className="rounded-full bg-[#f5f2eb] px-2.5 py-0.5 text-[11px] font-semibold text-[#57534e]">
                {pairQ.pair.category}
              </span>
              <h3 className="mt-1.5 font-serif text-lg font-semibold text-[#1c1917]">
                {pairQ.pair.contrastTitle}
              </h3>
              <p className="text-xs text-[#57534e]">{pairQ.pair.contrastFeature}</p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={playMinimalPairTarget}
                className="inline-flex items-center gap-2 rounded-xl bg-[#b45309] px-4 py-2.5 text-sm font-semibold text-[#fbf9f5] shadow-xs transition-colors hover:bg-[#92400e]"
              >
                <Volume2 className="h-4 w-4" />
                <span>Play Target ({accent} · {rate}x)</span>
              </button>
            </div>
          </div>

          <p className="mt-4 text-sm text-[#57534e]">
            Listen to the spoken word and select the matching word and IPA transcription:
          </p>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            {(['A', 'B'] as const).map((side) => {
              const item = side === 'A' ? pairQ.pair.itemA : pairQ.pair.itemB;
              const isChosen = pairPicked === side;
              const isRight = pairPicked !== null && side === pairQ.targetSide;
              const isWrong = pairPicked !== null && isChosen && side !== pairQ.targetSide;
              const ipa = accent === 'RP' ? item.rp : item.ga;

              return (
                <div
                  key={side}
                  className={`flex flex-col justify-between rounded-2xl border-2 p-5 transition-all ${
                    isRight
                      ? 'border-emerald-500 bg-emerald-50/70'
                      : isWrong
                        ? 'border-rose-400 bg-rose-50/70'
                        : 'border-[#e7e5e4] bg-[#f5f2eb]/60 hover:border-[#d97706]'
                  }`}
                >
                  <button
                    type="button"
                    disabled={pairPicked !== null}
                    onClick={() => handlePickMinimalPair(side)}
                    className="text-left focus:outline-none"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold uppercase tracking-wider text-[#78716c]">
                        Option {side}
                      </span>
                      {isRight && <CheckCircle2 className="h-5 w-5 text-emerald-700" />}
                      {isWrong && <XCircle className="h-5 w-5 text-rose-700" />}
                    </div>
                    <div className="mt-2 font-serif text-3xl font-semibold text-[#1c1917]">
                      {item.word}
                    </div>
                    <div className="ipa-font mt-1 text-lg font-medium text-[#b45309]">
                      {ipa}
                    </div>
                    <div className="ipa-font mt-0.5 text-xs text-[#78716c]">
                      {accent === 'RP' ? `GA ${item.ga}` : `RP ${item.rp}`}
                    </div>
                  </button>

                  {pairPicked !== null && (
                    <div className="mt-4 border-t border-[#e7e5e4] pt-3">
                      <AudioButton
                        text={item.word}
                        speechId={`pair-compare-${pairQ.pair.id}-${side}`}
                        label={`Compare "${item.word}"`}
                        size="sm"
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {pairPicked !== null && (
            <div className="mt-5 flex flex-col justify-between gap-4 rounded-xl border border-[#e7e5e4] bg-[#f5f2eb] p-4 sm:flex-row sm:items-center">
              <div className="text-xs leading-relaxed text-[#57534e]">
                <strong className="text-[#1c1917]">
                  Target was &ldquo;{targetItem.word}&rdquo; ({accent === 'RP' ? targetItem.rp : targetItem.ga}):
                </strong>{' '}
                {pairQ.pair.explanation}
              </div>
              <button
                type="button"
                onClick={() => nextMinimalPair(true)}
                className="shrink-0 rounded-xl bg-[#1c1917] px-4 py-2.5 text-xs font-semibold text-[#fbf9f5] hover:bg-[#292524]"
              >
                Next Minimal Pair →
              </button>
            </div>
          )}
        </div>
      )}

      {/* Saved Review Mistakes List */}
      <div className="rounded-2xl border border-[#e7e5e4] bg-[#f5f2eb] p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-[#b45309]" />
            <h3 className="font-serif text-base font-semibold text-[#1c1917]">
              Review Mistakes
            </h3>
          </div>
          <span className="rounded-full bg-[#fbf9f5] px-2.5 py-0.5 text-xs font-semibold text-[#57534e]">
            {mistakes.filter((m) => !m.isResolved).length} active · {mistakes.length} total
          </span>
        </div>

        {mistakes.length === 0 ? (
          <p className="mt-3 text-xs text-[#57534e]">
            No mistakes recorded yet. Missed questions will appear here automatically for targeted review.
          </p>
        ) : (
          <div className="mt-4 space-y-2.5">
            {mistakes.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col justify-between gap-3 rounded-xl border p-4 transition-opacity sm:flex-row sm:items-center ${
                  m.isResolved
                    ? 'border-[#e7e5e4] bg-[#fbf9f5]/60 opacity-70'
                    : 'border-[#e7e5e4] bg-[#fbf9f5]'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-[#1c1917]">{m.prompt}</span>
                    {m.isResolved && (
                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                        Reviewed
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
                    <span className="text-rose-700">
                      Your answer: <strong className="ipa-font">{m.userAnswer}</strong>
                    </span>
                    <span className="text-emerald-800">
                      Correct: <strong className="ipa-font">{m.correctAnswer}</strong>
                    </span>
                  </div>
                  <p className="text-[11px] text-[#57534e]">{m.explanation}</p>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {m.audioWord && (
                    <AudioButton
                      text={m.audioWord}
                      speechId={`mistake-${m.id}`}
                      label="Listen"
                      size="sm"
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => toggleMistakeResolved(m)}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                      m.isResolved
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                        : 'border-[#e7e5e4] bg-[#f5f2eb] text-[#57534e] hover:border-[#d97706] hover:text-[#1c1917]'
                    }`}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>{m.isResolved ? 'Reviewed' : 'Mark reviewed'}</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
