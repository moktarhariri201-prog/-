'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Delete,
  Eye,
  HelpCircle,
  RotateCcw,
  Shuffle,
  XCircle,
} from 'lucide-react';
import {
  IPA_KEYBOARD_GROUPS,
  PRACTICE_WORDS,
  type PracticeWord,
} from '@/data/phoneticsData';
import { usePhonetics } from '@/components/PhoneticsContext';
import { AudioButton } from '@/components/AudioButton';

type DiffToken = {
  char: string;
  status: 'match' | 'missing' | 'extra';
};

function normalizeIpaInput(raw: string): string {
  return raw
    .trim()
    .replace(/^[/[\]]+|[/[\]]+$/g, '')
    .replace(/\s+/g, '')
    .replace(/:/g, 'ː')
    .replace(/'/g, 'ˈ')
    .replace(/,/g, 'ˌ')
    .replace(/g/g, 'ɡ');
}

function computeSymbolDiff(entered: string, expected: string): DiffToken[] {
  const a = Array.from(entered);
  const b = Array.from(expected);
  const m = a.length;
  const n = b.length;

  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      dp[i][j] =
        a[i - 1] === b[j - 1]
          ? dp[i - 1][j - 1] + 1
          : Math.max(dp[i - 1][j], dp[i][j - 1]);
    }
  }

  const tokens: DiffToken[] = [];
  let i = m;
  let j = n;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && a[i - 1] === b[j - 1]) {
      tokens.push({ char: a[i - 1], status: 'match' });
      i--;
      j--;
    } else if (j > 0 && (i === 0 || dp[i][j - 1] >= dp[i - 1][j])) {
      tokens.push({ char: b[j - 1], status: 'missing' });
      j--;
    } else if (i > 0) {
      tokens.push({ char: a[i - 1], status: 'extra' });
      i--;
    }
  }

  return tokens.reverse();
}

export function TranscriptionModule() {
  const { accent, isProfileReady } = usePhonetics();
  const [categoryFilter, setCategoryFilter] = useState<'All' | PracticeWord['category']>('All');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [inputValue, setInputValue] = useState('');
  const [showHint, setShowHint] = useState(false);
  const [result, setResult] = useState<{
    checked: boolean;
    isCorrect: boolean;
    normalizedInput: string;
    target: string;
    diff: DiffToken[];
    revealed: boolean;
  }>({
    checked: false,
    isCorrect: false,
    normalizedInput: '',
    target: '',
    diff: [],
    revealed: false,
  });
  const [solvedIds, setSolvedIds] = useState<string[]>([]);

  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let cancelled = false;

    Promise.resolve().then(() => {
      if (cancelled) return;
      try {
        const raw = window.localStorage.getItem('pf_transcription_solved_ids');
        if (raw) {
          const parsed = JSON.parse(raw) as unknown;
          if (Array.isArray(parsed)) {
            const loaded = parsed.filter((item): item is string => typeof item === 'string');
            if (loaded.length > 0) {
              setSolvedIds((prev) => Array.from(new Set([...prev, ...loaded])));
            }
          }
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

    async function loadProgress() {
      try {
        const res = await fetch('/api/transcription', { cache: 'no-store' });
        if (!res.ok) return;
        const data = (await res.json()) as { ok?: boolean; solvedIds?: string[] };
        if (cancelled || !data.ok || !Array.isArray(data.solvedIds)) return;

        setSolvedIds((prev) => {
          const merged = Array.from(new Set([...prev, ...data.solvedIds!]));
          try {
            window.localStorage.setItem('pf_transcription_solved_ids', JSON.stringify(merged));
          } catch {
            // Ignore storage errors
          }
          return merged;
        });
      } catch {
        // Offline resilience: keep local state
      }
    }

    loadProgress();
    return () => {
      cancelled = true;
    };
  }, [isProfileReady]);

  const filteredWords = useMemo(() => {
    if (categoryFilter === 'All') return PRACTICE_WORDS;
    return PRACTICE_WORDS.filter((w) => w.category === categoryFilter);
  }, [categoryFilter]);

  const safeIndex = currentIndex < filteredWords.length ? currentIndex : 0;
  const currentWord = filteredWords[safeIndex] ?? PRACTICE_WORDS[0];
  const activeTarget = accent === 'RP' ? currentWord.rp : currentWord.ga;
  const activeAccepted = accent === 'RP' ? currentWord.rpAccepted : currentWord.gaAccepted;

  const resetForWord = (nextIdx: number) => {
    setCurrentIndex(nextIdx);
    setInputValue('');
    setShowHint(false);
    setResult({
      checked: false,
      isCorrect: false,
      normalizedInput: '',
      target: '',
      diff: [],
      revealed: false,
    });
  };

  const handleCategoryChange = (cat: 'All' | PracticeWord['category']) => {
    setCategoryFilter(cat);
    resetForWord(0);
  };

  const insertSymbol = (symbol: string) => {
    const el = inputRef.current;
    if (!el) {
      setInputValue((prev) => prev + symbol);
      return;
    }

    const start = el.selectionStart ?? inputValue.length;
    const end = el.selectionEnd ?? inputValue.length;
    const updated = inputValue.slice(0, start) + symbol + inputValue.slice(end);
    setInputValue(updated);

    if (result.checked) {
      setResult((prev) => ({ ...prev, checked: false, revealed: false }));
    }

    requestAnimationFrame(() => {
      el.focus();
      const nextCaret = start + symbol.length;
      el.setSelectionRange(nextCaret, nextCaret);
    });
  };

  const handleBackspace = () => {
    const el = inputRef.current;
    if (!el) {
      const chars = Array.from(inputValue);
      chars.pop();
      setInputValue(chars.join(''));
      return;
    }
    const start = el.selectionStart ?? inputValue.length;
    const end = el.selectionEnd ?? inputValue.length;
    if (start !== end) {
      const updated = inputValue.slice(0, start) + inputValue.slice(end);
      setInputValue(updated);
      requestAnimationFrame(() => {
        el.focus();
        el.setSelectionRange(start, start);
      });
      return;
    }
    if (start === 0) return;
    const beforeChars = Array.from(inputValue.slice(0, start));
    const removed = beforeChars.pop() ?? '';
    const updated = beforeChars.join('') + inputValue.slice(end);
    const newPos = start - removed.length;
    setInputValue(updated);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(newPos, newPos);
    });
  };

  const handleCheck = (e?: React.FormEvent) => {
    e?.preventDefault();
    const normalized = normalizeIpaInput(inputValue);
    if (!normalized) return;

    const normalizedAccepted = activeAccepted.map(normalizeIpaInput);
    const isCorrect = normalizedAccepted.includes(normalized);
    const targetNorm = normalizeIpaInput(activeTarget);
    const diff = isCorrect ? [] : computeSymbolDiff(normalized, targetNorm);

    setResult({
      checked: true,
      isCorrect,
      normalizedInput: normalized,
      target: targetNorm,
      diff,
      revealed: false,
    });

    if (isCorrect) {
      const key = `${accent}:${currentWord.id}`;
      setSolvedIds((prev) => {
        const next = prev.includes(key) ? prev : [...prev, key];
        try {
          window.localStorage.setItem('pf_transcription_solved_ids', JSON.stringify(next));
        } catch {
          // Ignore storage errors
        }
        return next;
      });
    }

    fetch('/api/transcription', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        wordId: currentWord.id,
        accent,
        isMastered: isCorrect,
        submittedIpa: normalized,
      }),
    }).catch(() => {
      // Offline resilience: local state already updated
    });
  };

  const handleReveal = () => {
    setInputValue(activeTarget);
    setResult({
      checked: true,
      isCorrect: true,
      normalizedInput: normalizeIpaInput(activeTarget),
      target: normalizeIpaInput(activeTarget),
      diff: [],
      revealed: true,
    });
  };

  const goRandom = () => {
    if (filteredWords.length <= 1) return;
    let next = safeIndex;
    while (next === safeIndex) {
      next = Math.floor(Math.random() * filteredWords.length);
    }
    resetForWord(next);
  };

  return (
    <div className="space-y-6">
      {/* Top Bar: Filters & Progress */}
      <div className="flex flex-col gap-4 rounded-2xl border border-[#e7e5e4] bg-[#f5f2eb] p-5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="font-serif text-xl font-semibold text-[#1c1917]">
            Phonetic Transcription Trainer &amp; IPA Keyboard
          </h2>
          <p className="mt-1 text-sm text-[#57534e]">
            Transcribe the prompt word into{' '}
            <strong className="font-medium text-[#1c1917]">
              {accent === 'RP' ? 'British (RP)' : 'American (GA)'}
            </strong>{' '}
            IPA using the on-screen keyboard. Slashes <code className="rounded bg-[#fbf9f5] px-1">/ /</code> are added automatically.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-xl border border-[#e7e5e4] bg-[#fbf9f5] px-3 py-1.5 text-xs font-semibold text-[#1c1917]">
            Mastered ({accent}):{' '}
            <span className="text-[#b45309]">
              {solvedIds.filter((id) => id.startsWith(`${accent}:`)).length}
            </span>{' '}
            / {PRACTICE_WORDS.length}
          </span>
        </div>
      </div>

      {/* Category Filter Pills */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              'All',
              'RP vs. GA Classic',
              'Consonant Focus',
              'Vowel Contrast',
              'Multisyllabic Stress',
            ] as const
          ).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => handleCategoryChange(cat)}
              className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all ${
                categoryFilter === cat
                  ? 'border-[#1c1917] bg-[#1c1917] text-[#fbf9f5]'
                  : 'border-[#e7e5e4] bg-[#fbf9f5] text-[#57534e] hover:border-[#d6d3d1] hover:text-[#1c1917]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Word Quick Selector */}
        <div className="flex items-center gap-1.5 text-xs text-[#57534e]">
          <span>
            Word {safeIndex + 1} of {filteredWords.length}
          </span>
          <button
            type="button"
            onClick={() =>
              resetForWord((safeIndex - 1 + filteredWords.length) % filteredWords.length)
            }
            aria-label="Previous word"
            className="rounded-lg border border-[#e7e5e4] bg-[#fbf9f5] p-1.5 text-[#1c1917] hover:border-[#d97706]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => resetForWord((safeIndex + 1) % filteredWords.length)}
            aria-label="Next word"
            className="rounded-lg border border-[#e7e5e4] bg-[#fbf9f5] p-1.5 text-[#1c1917] hover:border-[#d97706]"
          >
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={goRandom}
            title="Random word"
            className="inline-flex items-center gap-1 rounded-lg border border-[#e7e5e4] bg-[#fbf9f5] px-2.5 py-1.5 font-medium text-[#1c1917] hover:border-[#d97706]"
          >
            <Shuffle className="h-3.5 w-3.5" />
            <span>Random</span>
          </button>
        </div>
      </div>

      {/* Prompt + Input Card */}
      <div className="rounded-2xl border border-[#e7e5e4] bg-[#fbf9f5] p-5 shadow-xs sm:p-7">
        <div className="flex flex-col gap-4 border-b border-[#e7e5e4] pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-[#f5f2eb] px-2.5 py-0.5 text-[11px] font-semibold text-[#57534e]">
                {currentWord.category}
              </span>
              <span className="rounded-full border border-[#d97706]/30 bg-[#d97706]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#b45309]">
                {currentWord.difficulty}
              </span>
            </div>
            <h3 className="mt-2 font-serif text-4xl font-semibold tracking-tight text-[#1c1917] sm:text-5xl">
              {currentWord.word}
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <AudioButton
              text={currentWord.word}
              speechId={`transcribe-${currentWord.id}`}
              label={`Hear (${accent})`}
              variant="primary"
              size="md"
              showSpeedToggle
            />
            <button
              type="button"
              onClick={() => setShowHint((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#e7e5e4] bg-[#f5f2eb] px-3 py-2 text-xs font-semibold text-[#1c1917] hover:border-[#d97706]"
            >
              <HelpCircle className="h-3.5 w-3.5 text-[#d97706]" />
              <span>{showHint ? 'Hide Hint' : 'Hint'}</span>
            </button>
          </div>
        </div>

        {showHint && (
          <div className="mt-4 rounded-xl border border-[#d97706]/30 bg-[#fffbeb] px-4 py-2.5 text-xs text-[#92400e]">
            <strong>Articulatory Hint:</strong> {currentWord.hint}
          </div>
        )}

        {/* Transcription Input Form */}
        <form onSubmit={handleCheck} className="mt-5 space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-stretch">
            <div className="relative flex flex-1 items-center rounded-xl border-2 border-[#e7e5e4] bg-white px-4 focus-within:border-[#d97706]">
              <span className="ipa-font select-none text-2xl font-medium text-[#78716c]">/</span>
              <input
                ref={inputRef}
                type="text"
                value={inputValue}
                onChange={(e) => {
                  setInputValue(e.target.value);
                  if (result.checked) {
                    setResult((prev) => ({ ...prev, checked: false, revealed: false }));
                  }
                }}
                placeholder={`Type ${accent} IPA (e.g. ${activeTarget})`}
                aria-label="IPA transcription input"
                autoComplete="off"
                spellCheck={false}
                className="ipa-font w-full bg-transparent px-2 py-3.5 text-2xl font-medium tracking-wide text-[#1c1917] placeholder:text-base placeholder:font-sans placeholder:text-[#a8a29e] focus:outline-none"
              />
              <span className="ipa-font select-none text-2xl font-medium text-[#78716c]">/</span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleBackspace}
                title="Backspace"
                className="flex h-full items-center justify-center rounded-xl border border-[#e7e5e4] bg-[#f5f2eb] px-3.5 py-3 text-[#1c1917] hover:border-[#d97706]"
              >
                <Delete className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setInputValue('');
                  setResult({
                    checked: false,
                    isCorrect: false,
                    normalizedInput: '',
                    target: '',
                    diff: [],
                    revealed: false,
                  });
                  inputRef.current?.focus();
                }}
                title="Clear input"
                className="flex h-full items-center justify-center rounded-xl border border-[#e7e5e4] bg-[#f5f2eb] px-3.5 py-3 text-[#1c1917] hover:border-[#d97706]"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
              <button
                type="submit"
                disabled={!inputValue.trim()}
                className="rounded-xl bg-[#b45309] px-5 py-3 text-sm font-semibold text-[#fbf9f5] shadow-xs transition-colors hover:bg-[#92400e] disabled:cursor-not-allowed disabled:opacity-45"
              >
                Check
              </button>
              <button
                type="button"
                onClick={handleReveal}
                title="Reveal target IPA"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#e7e5e4] bg-[#f5f2eb] px-3.5 py-3 text-xs font-semibold text-[#57534e] hover:border-[#d97706] hover:text-[#1c1917]"
              >
                <Eye className="h-4 w-4" />
                <span className="hidden sm:inline">Reveal</span>
              </button>
            </div>
          </div>
        </form>

        {/* Validation Feedback & Symbol-Level Diff */}
        {result.checked && (
          <div
            className={`mt-5 rounded-xl border p-4 ${
              result.isCorrect
                ? 'border-emerald-300 bg-emerald-50/70'
                : 'border-amber-300 bg-amber-50/70'
            }`}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                {result.isCorrect ? (
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
                ) : (
                  <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#b45309]" />
                )}
                <div>
                  <p className="text-sm font-semibold text-[#1c1917]">
                    {result.revealed
                      ? `Target ${accent} transcription shown:`
                      : result.isCorrect
                        ? `Accurate ${accent} transcription!`
                        : `Close — check the highlighted symbol differences for ${accent}:`}
                  </p>

                  {!result.isCorrect && (
                    <div className="mt-2.5 space-y-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="mr-1 text-xs font-medium text-[#57534e]">Diff:</span>
                        <span className="ipa-font text-lg text-[#78716c]">/</span>
                        {result.diff.map((token, idx) => (
                          <span
                            key={`${token.char}-${idx}`}
                            title={
                              token.status === 'match'
                                ? 'Correct symbol'
                                : token.status === 'missing'
                                  ? `Missing expected symbol "${token.char}"`
                                  : `Unexpected symbol "${token.char}"`
                            }
                            className={`ipa-font inline-flex items-center rounded px-1.5 py-0.5 text-lg font-semibold ${
                              token.status === 'match'
                                ? 'bg-emerald-100 text-emerald-900'
                                : token.status === 'missing'
                                  ? 'border border-dashed border-amber-600 bg-amber-100 text-amber-950'
                                  : 'bg-rose-100 text-rose-800 line-through'
                            }`}
                          >
                            {token.status === 'missing' ? `+${token.char}` : token.char}
                          </span>
                        ))}
                        <span className="ipa-font text-lg text-[#78716c]">/</span>
                      </div>
                      <p className="text-[11px] text-[#57534e]">
                        Green = matched · Dashed amber (+symbol) = missing · Strikethrough = remove/replace.
                      </p>
                    </div>
                  )}

                  {/* Comparative RP vs GA readout */}
                  <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <div
                      className={`rounded-lg border px-3 py-2 text-xs ${
                        accent === 'RP'
                          ? 'border-[#d97706]/40 bg-[#fbf9f5]'
                          : 'border-[#e7e5e4] bg-[#fbf9f5]/70'
                      }`}
                    >
                      <span className="font-semibold text-[#1c1917]">British (RP): </span>
                      <span className="ipa-font text-sm font-semibold text-[#b45309]">
                        /{currentWord.rp}/
                      </span>
                      <p className="mt-0.5 text-[#57534e]">{currentWord.rpNote}</p>
                    </div>
                    <div
                      className={`rounded-lg border px-3 py-2 text-xs ${
                        accent === 'GA'
                          ? 'border-[#d97706]/40 bg-[#fbf9f5]'
                          : 'border-[#e7e5e4] bg-[#fbf9f5]/70'
                      }`}
                    >
                      <span className="font-semibold text-[#1c1917]">American (GA): </span>
                      <span className="ipa-font text-sm font-semibold text-[#b45309]">
                        /{currentWord.ga}/
                      </span>
                      <p className="mt-0.5 text-[#57534e]">{currentWord.gaNote}</p>
                    </div>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => resetForWord((safeIndex + 1) % filteredWords.length)}
                className="shrink-0 rounded-xl bg-[#1c1917] px-3.5 py-2 text-xs font-semibold text-[#fbf9f5] hover:bg-[#292524]"
              >
                Next Word →
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Custom On-Screen IPA Keyboard */}
      <div className="rounded-2xl border border-[#e7e5e4] bg-[#f5f2eb] p-5 shadow-xs">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-serif text-base font-semibold text-[#1c1917]">
              On-Screen IPA Keyboard
            </h3>
            <p className="text-xs text-[#57534e]">
              Tap any symbol or stress mark to insert it directly at the cursor.
            </p>
          </div>
          <span className="rounded-full border border-[#e7e5e4] bg-[#fbf9f5] px-2.5 py-1 text-[11px] font-medium text-[#57534e]">
            Stress mark <span className="ipa-font font-semibold text-[#b45309]">ˈ</span> precedes the stressed syllable
          </span>
        </div>

        <div className="space-y-5">
          {IPA_KEYBOARD_GROUPS.map((group) => (
            <div key={group.title}>
              <div className="mb-2 flex items-baseline gap-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[#1c1917]">
                  {group.title}
                </h4>
                <span className="text-[11px] text-[#57534e]">{group.subtitle}</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {group.keys.map((keyItem) => (
                  <button
                    key={`${group.title}-${keyItem.symbol}`}
                    type="button"
                    onClick={() => insertSymbol(keyItem.symbol)}
                    title={keyItem.hint ? `${keyItem.symbol} (${keyItem.hint})` : keyItem.symbol}
                    className="group flex min-w-[2.75rem] flex-col items-center justify-center rounded-xl border border-[#e7e5e4] bg-[#fbf9f5] px-2.5 py-2 transition-all hover:border-[#d97706] hover:bg-[#fffbeb] active:scale-95"
                  >
                    <span className="ipa-font text-lg font-semibold leading-none text-[#1c1917] group-hover:text-[#b45309]">
                      {keyItem.symbol}
                    </span>
                    {keyItem.hint && (
                      <span className="mt-1 text-[9px] leading-none text-[#78716c]">
                        {keyItem.hint}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Quick Word Bank Strip */}
      <div className="rounded-2xl border border-[#e7e5e4] bg-[#fbf9f5] p-4">
        <div className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-[#57534e]">
          Word Deck ({filteredWords.length} items)
        </div>
        <div className="flex flex-wrap gap-1.5">
          {filteredWords.map((w, idx) => {
            const isCurrent = idx === safeIndex;
            const isSolved = solvedIds.includes(`${accent}:${w.id}`);
            return (
              <button
                key={w.id}
                type="button"
                onClick={() => resetForWord(idx)}
                className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-all ${
                  isCurrent
                    ? 'border-[#d97706] bg-[#d97706]/15 font-semibold text-[#1c1917]'
                    : isSolved
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                      : 'border-[#e7e5e4] bg-[#f5f2eb]/70 text-[#57534e] hover:border-[#d6d3d1] hover:text-[#1c1917]'
                }`}
              >
                {w.word}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
