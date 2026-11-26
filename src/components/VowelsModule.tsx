'use client';

import React, { useMemo, useState } from 'react';
import { CircleDot, MoveRight, Sparkles } from 'lucide-react';
import {
  KEY_RP_GA_DIFFERENCES,
  VOWELS,
  WELLS_LEXICAL_SETS,
  type VowelPhoneme,
} from '@/data/phoneticsData';
import { usePhonetics } from '@/components/PhoneticsContext';
import { AudioButton } from '@/components/AudioButton';

const HEIGHT_ROWS: VowelPhoneme['chartRow'][] = ['Close', 'Close-mid', 'Open-mid', 'Open'];
const BACKNESS_COLS: VowelPhoneme['backness'][] = ['Front', 'Central', 'Back'];

export function VowelsModule() {
  const { accent, rate, speak, isHeaderHidden } = usePhonetics();
  const [selectedId, setSelectedId] = useState<string>('i-long');
  const [chartLayer, setChartLayer] = useState<'monophthongs' | 'diphthongs'>('monophthongs');

  const selectedVowel = useMemo(
    () => VOWELS.find((v) => v.id === selectedId) ?? VOWELS[0],
    [selectedId]
  );

  const monophthongs = useMemo(
    () => VOWELS.filter((v) => v.category === 'monophthong'),
    []
  );
  const closingDiphthongs = useMemo(
    () => VOWELS.filter((v) => v.category === 'diphthong' && v.diphthongType === 'Closing'),
    []
  );
  const centeringDiphthongs = useMemo(
    () => VOWELS.filter((v) => v.category === 'diphthong' && v.diphthongType === 'Centering'),
    []
  );
  const rColoredVowels = useMemo(
    () => VOWELS.filter((v) => v.category === 'r-colored'),
    []
  );

  const chartNodes = useMemo(() => {
    if (chartLayer === 'monophthongs') {
      return monophthongs;
    }
    return VOWELS.filter((v) => v.category === 'diphthong');
  }, [chartLayer, monophthongs]);

  const getDisplaySymbol = (vowel: VowelPhoneme) =>
    accent === 'RP' ? vowel.rpSymbol : vowel.gaSymbol;

  const handleSelectVowel = (vowel: VowelPhoneme) => {
    setSelectedId(vowel.id);
    const firstWord = vowel.examples[0]?.word ?? 'vowel';
    const phonemeAudio = accent === 'RP' ? vowel.rpAudioFile : vowel.gaAudioFile;
    speak(firstWord, {
      accent,
      rate,
      id: `vowel-${vowel.id}`,
      audioUrl: phonemeAudio,
    });
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col gap-4 rounded-2xl border border-[#e7e5e4] bg-[#f5f2eb] p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-serif text-xl font-semibold text-[#1c1917]">
            Vowel Quadrilateral, Diphthongs &amp; Rhotic Variants
          </h2>
          <p className="mt-1 text-sm text-[#57534e]">
            Click any vowel to hear an example word in{' '}
            <strong className="font-medium text-[#1c1917]">
              {accent === 'RP' ? 'British (RP)' : 'American (GA)'}
            </strong>{' '}
            and inspect tongue height, backness, lip rounding, and cross-accent realizations.
          </p>
        </div>

        <div className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-[#e7e5e4] bg-[#fbf9f5] p-1">
          <button
            type="button"
            onClick={() => setChartLayer('monophthongs')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              chartLayer === 'monophthongs'
                ? 'bg-[#1c1917] text-[#fbf9f5]'
                : 'text-[#57534e] hover:text-[#1c1917]'
            }`}
          >
            Monophthongs on Chart
          </button>
          <button
            type="button"
            onClick={() => setChartLayer('diphthongs')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              chartLayer === 'diphthongs'
                ? 'bg-[#1c1917] text-[#fbf9f5]'
                : 'text-[#57534e] hover:text-[#1c1917]'
            }`}
          >
            Diphthong Glides
          </button>
        </div>
      </div>

      {/* Main Layout: Quadrilateral + Matrix on left, Vowel Inspector on right */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="space-y-6 xl:col-span-7 2xl:col-span-8">
          {/* Interactive IPA Vowel Quadrilateral */}
          <div className="rounded-2xl border border-[#e7e5e4] bg-[#fbf9f5] p-4 shadow-xs sm:p-6">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#57534e]">
                <span>IPA Vowel Quadrilateral</span>
                <span className="rounded-full bg-[#f5f2eb] px-2 py-0.5 text-[10px] font-medium normal-case text-[#57534e]">
                  {chartLayer === 'monophthongs' ? '12 Monophthongs' : '8 Diphthong Trajectories'}
                </span>
              </div>
              <div className="flex items-center gap-3 text-[11px] text-[#57534e]">
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-full border border-[#57534e] bg-[#fbf9f5]" />
                  Unrounded
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#b45309]" />
                  Rounded
                </span>
              </div>
            </div>

            {/* Responsive Trapezoid Container */}
            <div className="relative mx-auto aspect-[16/10] w-full max-w-2xl select-none">
              {/* Top Backness Labels */}
              <div className="grid grid-cols-3 pb-1 text-center text-[11px] font-semibold uppercase tracking-wider text-[#57534e]">
                <span className="text-left pl-[8%]">Front</span>
                <span>Central</span>
                <span className="text-right pr-[6%]">Back</span>
              </div>

              <div className="relative h-[88%] w-full">
                {/* SVG Quadrilateral Grid & Glide Arrows */}
                <svg
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                  className="h-full w-full"
                  aria-hidden="true"
                >
                  <defs>
                    <marker
                      id="glide-arrow"
                      markerWidth="4"
                      markerHeight="4"
                      refX="3"
                      refY="2"
                      orient="auto"
                    >
                      <path d="M0,0 L4,2 L0,4 Z" fill="#d97706" />
                    </marker>
                  </defs>

                  {/* Outer IPA Trapezoid: Close (10..92, y=10) -> Open (38..92, y=90) */}
                  <polygon
                    points="10,10 92,10 92,90 38,90"
                    fill="#f5f2eb"
                    fillOpacity="0.6"
                    stroke="#d6d3d1"
                    strokeWidth="0.7"
                  />

                  {/* Central Axis */}
                  <line x1="51" y1="10" x2="65" y2="90" stroke="#e7e5e4" strokeWidth="0.6" strokeDasharray="1.5 1.5" />

                  {/* Close-mid line (y=37) */}
                  <line x1="19.5" y1="37" x2="92" y2="37" stroke="#d6d3d1" strokeWidth="0.6" />

                  {/* Open-mid line (y=63) */}
                  <line x1="28.7" y1="63" x2="92" y2="63" stroke="#d6d3d1" strokeWidth="0.6" />

                  {/* Diphthong Glide Arrows */}
                  {chartLayer === 'diphthongs' &&
                    chartNodes.map((v) =>
                      v.glideEndX !== undefined && v.glideEndY !== undefined ? (
                        <line
                          key={`glide-${v.id}`}
                          x1={v.chartX}
                          y1={v.chartY}
                          x2={v.glideEndX}
                          y2={v.glideEndY}
                          stroke={v.id === selectedVowel.id ? '#b45309' : '#d97706'}
                          strokeWidth={v.id === selectedVowel.id ? '1.1' : '0.65'}
                          strokeOpacity={v.id === selectedVowel.id ? '0.95' : '0.45'}
                          strokeDasharray={v.diphthongType === 'Centering' ? '1.6 1.2' : undefined}
                          markerEnd="url(#glide-arrow)"
                        />
                      ) : null
                    )}
                </svg>

                {/* Left Height Labels */}
                <div className="pointer-events-none absolute inset-y-0 left-0 flex flex-col justify-between py-[6%] text-[10px] font-semibold uppercase tracking-wider text-[#78716c]">
                  <span>Close</span>
                  <span>Close-mid</span>
                  <span>Open-mid</span>
                  <span>Open</span>
                </div>

                {/* Interactive Vowel Nodes */}
                {chartNodes.map((vowel) => {
                  const isSelected = vowel.id === selectedVowel.id;
                  const display = getDisplaySymbol(vowel);
                  const isRounded = vowel.rounding === 'Rounded';
                  const accentMismatch =
                    (accent === 'GA' && vowel.accentFocus === 'RP') ||
                    (accent === 'RP' && vowel.accentFocus === 'GA');

                  return (
                    <button
                      key={vowel.id}
                      type="button"
                      onClick={() => handleSelectVowel(vowel)}
                      style={{ left: `${vowel.chartX}%`, top: `${vowel.chartY}%` }}
                      title={`${vowel.lexicalSet} /${display}/ — ${vowel.height} ${vowel.backness} ${vowel.rounding}`}
                      className={`absolute -translate-x-1/2 -translate-y-1/2 flex h-10 min-w-[2.5rem] items-center justify-center rounded-full border px-2 transition-all sm:h-11 sm:min-w-[2.75rem] ${
                        isSelected
                          ? 'z-20 scale-110 border-[#b45309] bg-[#1c1917] text-[#fbf9f5] shadow-md ring-2 ring-[#d97706]/50'
                          : isRounded
                            ? 'z-10 border-[#d97706]/50 bg-[#fef3c7] text-[#92400e] hover:scale-105 hover:border-[#b45309]'
                            : 'z-10 border-[#d6d3d1] bg-[#fbf9f5] text-[#1c1917] hover:scale-105 hover:border-[#d97706]'
                      } ${accentMismatch ? 'opacity-60 border-dashed' : ''}`}
                    >
                      <span className="ipa-font text-sm font-semibold sm:text-base">{display}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Structured Height × Backness Reference Grid (Monophthongs) */}
          <div className="rounded-2xl border border-[#e7e5e4] bg-[#fbf9f5] p-5 shadow-xs">
            <h3 className="font-serif text-base font-semibold text-[#1c1917]">
              Monophthongs by Tongue Height &amp; Backness
            </h3>
            <p className="mt-0.5 text-xs text-[#57534e]">
              Click any cell item to hear its word and view RP / GA alignment.
            </p>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[520px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-[#e7e5e4] text-[11px] font-semibold uppercase tracking-wider text-[#57534e]">
                    <th className="py-2 pr-3">Height \ Backness</th>
                    {BACKNESS_COLS.map((col) => (
                      <th key={col} className="px-2 py-2 text-center">
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e7e5e4]">
                  {HEIGHT_ROWS.map((row) => (
                    <tr key={row}>
                      <th className="py-2.5 pr-3 text-xs font-semibold text-[#1c1917]">{row}</th>
                      {BACKNESS_COLS.map((col) => {
                        const matches = monophthongs.filter(
                          (v) => v.chartRow === row && v.backness === col
                        );
                        return (
                          <td key={`${row}-${col}`} className="px-2 py-2 text-center align-middle">
                            {matches.length > 0 ? (
                              <div className="flex flex-wrap items-center justify-center gap-1.5">
                                {matches.map((v) => {
                                  const active = v.id === selectedVowel.id;
                                  const sym = getDisplaySymbol(v);
                                  return (
                                    <button
                                      key={v.id}
                                      type="button"
                                      onClick={() => handleSelectVowel(v)}
                                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs transition-all ${
                                        active
                                          ? 'border-[#d97706] bg-[#d97706]/15 font-semibold text-[#1c1917]'
                                          : 'border-[#e7e5e4] bg-[#f5f2eb] text-[#1c1917] hover:border-[#d97706]/60'
                                      }`}
                                    >
                                      <span className="ipa-font text-sm font-semibold text-[#b45309]">
                                        /{sym}/
                                      </span>
                                      <span className="text-[11px] text-[#57534e]">
                                        {v.examples[0]?.word}
                                      </span>
                                    </button>
                                  );
                                })}
                              </div>
                            ) : (
                              <span className="text-xs text-[#d6d3d1]">—</span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Diphthongs & R-Colored Vowels */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {/* Closing Diphthongs */}
            <div className="rounded-2xl border border-[#e7e5e4] bg-[#fbf9f5] p-5 shadow-xs">
              <div className="flex items-center justify-between">
                <h3 className="font-serif text-base font-semibold text-[#1c1917]">
                  Closing Diphthongs
                </h3>
                <span className="rounded-full bg-[#f5f2eb] px-2.5 py-0.5 text-[11px] font-medium text-[#57534e]">
                  Glide to /ɪ, ʊ/
                </span>
              </div>
              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {closingDiphthongs.map((v) => {
                  const active = v.id === selectedVowel.id;
                  const sym = getDisplaySymbol(v);
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => handleSelectVowel(v)}
                      className={`flex items-center justify-between rounded-xl border px-3 py-2.5 text-left transition-all ${
                        active
                          ? 'border-[#d97706] bg-[#d97706]/14 ring-1 ring-[#d97706]'
                          : 'border-[#e7e5e4] bg-[#f5f2eb]/70 hover:border-[#d97706]/60'
                      }`}
                    >
                      <div>
                        <span className="ipa-font text-base font-semibold text-[#b45309]">
                          /{sym}/
                        </span>
                        <span className="ml-2 text-xs font-medium text-[#1c1917]">
                          {v.examples[0]?.word}
                        </span>
                      </div>
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-[#57534e]">
                        {v.lexicalSet}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Centering Diphthongs (RP) */}
            <div className="rounded-2xl border border-[#e7e5e4] bg-[#fbf9f5] p-5 shadow-xs">
              <div className="flex items-center justify-between">
                <h3 className="font-serif text-base font-semibold text-[#1c1917]">
                  Centering Diphthongs
                </h3>
                <span className="rounded-full bg-[#f5f2eb] px-2.5 py-0.5 text-[11px] font-medium text-[#57534e]">
                  RP /ə/ vs. GA /ɹ/
                </span>
              </div>
              <div className="mt-3 space-y-2">
                {centeringDiphthongs.map((v) => {
                  const active = v.id === selectedVowel.id;
                  const sym = getDisplaySymbol(v);
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => handleSelectVowel(v)}
                      className={`flex w-full items-center justify-between rounded-xl border px-3 py-2.5 text-left transition-all ${
                        active
                          ? 'border-[#d97706] bg-[#d97706]/14 ring-1 ring-[#d97706]'
                          : 'border-[#e7e5e4] bg-[#f5f2eb]/70 hover:border-[#d97706]/60'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="ipa-font text-base font-semibold text-[#b45309]">
                          /{sym}/
                        </span>
                        <span className="text-xs font-medium text-[#1c1917]">
                          {v.examples[0]?.word}
                        </span>
                        <span className="ipa-font text-[11px] text-[#57534e]">
                          (RP /{v.rpSymbol}/ · GA /{v.gaSymbol}/)
                        </span>
                      </div>
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-[#57534e]">
                        {v.lexicalSet}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* R-Colored Vowels Section (Featured prominently when GA is active) */}
          <div
            className={`rounded-2xl border p-5 transition-all ${
              accent === 'GA'
                ? 'border-[#d97706] bg-[#fffbeb]/80 shadow-xs'
                : 'border-[#e7e5e4] bg-[#fbf9f5]'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className={`h-4 w-4 ${accent === 'GA' ? 'text-[#b45309]' : 'text-[#78716c]'}`} />
                <h3 className="font-serif text-base font-semibold text-[#1c1917]">
                  R-Colored (Rhotic) Vowels — American (GA)
                </h3>
              </div>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  accent === 'GA'
                    ? 'bg-[#b45309] text-[#fbf9f5]'
                    : 'bg-[#f5f2eb] text-[#57534e]'
                }`}
              >
                {accent === 'GA' ? 'Active in GA' : 'Switch to GA to hear rhoticity'}
              </span>
            </div>
            <p className="mt-1 text-xs text-[#57534e]">
              General American is rhotic: syllable-coda /ɹ/ fuses with or colors preceding vowels, whereas British RP drops coda /r/ and lengthens or centers the vowel.
            </p>

            <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              {rColoredVowels.map((v) => {
                const active = v.id === selectedVowel.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => handleSelectVowel(v)}
                    className={`rounded-xl border p-3 text-left transition-all ${
                      active
                        ? 'border-[#d97706] bg-[#fbf9f5] ring-1 ring-[#d97706]'
                        : 'border-[#e7e5e4] bg-[#fbf9f5] hover:border-[#d97706]/60'
                    }`}
                  >
                    <div className="flex items-baseline justify-between">
                      <span className="ipa-font text-xl font-semibold text-[#b45309]">
                        /{v.gaSymbol}/
                      </span>
                      <span className="ipa-font text-[11px] text-[#57534e]">
                        RP /{v.rpSymbol}/
                      </span>
                    </div>
                    <div className="mt-1 text-xs font-semibold text-[#1c1917]">
                      {v.examples[0]?.word}
                    </div>
                    <div className="mt-0.5 text-[10px] text-[#57534e]">{v.lexicalSet}</div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Panel: Selected Vowel Inspector */}
        <aside className="xl:col-span-5 2xl:col-span-4">
          <div
            className={`sticky rounded-2xl border border-[#e7e5e4] bg-[#f5f2eb] p-5 shadow-xs transition-[top] duration-300 ease-out sm:p-6 ${
              isHeaderHidden ? 'top-6' : 'top-32'
            }`}
          >
            <div className="flex items-start gap-4 border-b border-[#e7e5e4] pb-4">
              <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border border-[#d97706]/35 bg-[#fbf9f5] shadow-xs">
                <span className="ipa-font text-3xl font-semibold text-[#b45309]">
                  /{getDisplaySymbol(selectedVowel)}/
                </span>
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center rounded-full bg-[#d97706]/15 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-[#b45309]">
                    {selectedVowel.lexicalSet} Set
                  </span>
                  <span className="inline-flex items-center rounded-full border border-[#e7e5e4] bg-[#fbf9f5] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#57534e]">
                    ARPAbet: {selectedVowel.arpabetGa}
                  </span>
                </div>
                <h3 className="mt-1.5 font-serif text-lg font-semibold text-[#1c1917]">
                  {selectedVowel.height} {selectedVowel.backness} {selectedVowel.rounding}
                </h3>
                <p className="mt-0.5 text-xs text-[#57534e]">
                  RP <span className="ipa-font font-semibold text-[#1c1917]">/{selectedVowel.rpSymbol}/</span>
                  <MoveRight className="mx-1.5 inline h-3 w-3 text-[#78716c]" />
                  GA <span className="ipa-font font-semibold text-[#1c1917]">/{selectedVowel.gaSymbol}/</span>
                </p>
              </div>
            </div>

            {/* Audio Bar */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#e7e5e4] bg-[#fbf9f5] px-3.5 py-2.5">
              <AudioButton
                text={selectedVowel.examples[0]?.word ?? 'vowel'}
                audioUrl={accent === 'RP' ? selectedVowel.rpAudioFile : selectedVowel.gaAudioFile}
                speechId={`vowel-phoneme-${selectedVowel.id}`}
                label={`Phoneme /${getDisplaySymbol(selectedVowel)}/`}
                variant="primary"
                size="sm"
              />
              <AudioButton
                text={selectedVowel.examples[0]?.word ?? 'vowel'}
                speechId={`vowel-inspector-${selectedVowel.id}`}
                label={`Word "${selectedVowel.examples[0]?.word}"`}
                variant="secondary"
                size="sm"
                showSpeedToggle
              />
            </div>

            {/* Articulatory Properties Pills */}
            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <div className="rounded-xl border border-[#e7e5e4] bg-[#fbf9f5] p-3">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[#57534e]">
                  Lip Rounding
                </div>
                <div className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-[#1c1917]">
                  <CircleDot
                    className={`h-3.5 w-3.5 ${
                      selectedVowel.rounding === 'Rounded' ? 'text-[#b45309]' : 'text-[#78716c]'
                    }`}
                  />
                  <span>{selectedVowel.rounding}</span>
                </div>
              </div>

              <div className="rounded-xl border border-[#e7e5e4] bg-[#fbf9f5] p-3">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[#57534e]">
                  Length / Type
                </div>
                <div className="mt-1 text-sm font-semibold text-[#1c1917]">
                  {selectedVowel.length}
                  {selectedVowel.diphthongType ? ` (${selectedVowel.diphthongType})` : ''}
                </div>
              </div>

              <div className="rounded-xl border border-[#e7e5e4] bg-[#fbf9f5] p-3">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[#57534e]">
                  Tongue Height
                </div>
                <div className="mt-1 text-sm font-semibold text-[#1c1917]">
                  {selectedVowel.height}
                </div>
              </div>

              <div className="rounded-xl border border-[#e7e5e4] bg-[#fbf9f5] p-3">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[#57534e]">
                  Tongue Backness
                </div>
                <div className="mt-1 text-sm font-semibold text-[#1c1917]">
                  {selectedVowel.backness}
                </div>
              </div>
            </div>

            {/* Description & Comparative Note */}
            <div className="mt-4 space-y-3">
              <div className="rounded-xl border border-[#e7e5e4] bg-[#fbf9f5] p-3.5">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[#57534e]">
                  Articulatory Posture
                </h4>
                <p className="mt-1 text-xs leading-relaxed text-[#1c1917]">
                  {selectedVowel.description}
                </p>
              </div>

              <div className="rounded-xl border border-[#d97706]/25 bg-[#fffbeb]/80 p-3.5">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[#b45309]">
                  RP vs. GA Comparison
                </h4>
                <p className="mt-1 text-xs leading-relaxed text-[#57534e]">
                  {selectedVowel.rpVsGaNote}
                </p>
              </div>
            </div>

            {/* Comparative Examples */}
            <div className="mt-5">
              <h4 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-[#57534e]">
                Comparative Examples
              </h4>
              <div className="space-y-2">
                {selectedVowel.examples.map((ex) => (
                  <div
                    key={ex.word}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[#e7e5e4] bg-[#fbf9f5] px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#1c1917]">{ex.word}</div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-3 text-xs">
                        <span
                          className={`ipa-font ${
                            accent === 'RP' ? 'font-semibold text-[#b45309]' : 'text-[#57534e]'
                          }`}
                        >
                          RP {ex.rp}
                        </span>
                        <span
                          className={`ipa-font ${
                            accent === 'GA' ? 'font-semibold text-[#b45309]' : 'text-[#57534e]'
                          }`}
                        >
                          GA {ex.ga}
                        </span>
                      </div>
                      {ex.note && (
                        <p className="mt-0.5 text-[11px] text-[#78716c]">{ex.note}</p>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <AudioButton
                        text={ex.word}
                        speechId={`vowel-ex-${selectedVowel.id}-${ex.word}`}
                        size="sm"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </aside>
      </div>

      {/* Key RP vs GA Differences + Complete 27 Wells Lexical Sets */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* 10 Key RP vs GA Differences */}
        <section className="rounded-2xl border border-[#e7e5e4] bg-[#fbf9f5] p-5 shadow-xs lg:col-span-5">
          <h3 className="font-serif text-lg font-semibold text-[#1c1917]">
            10 Key RP vs. GA Differences
          </h3>
          <p className="mt-0.5 text-xs text-[#57534e]">
            Systematic phonological contrasts between Received Pronunciation and General American.
          </p>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#e7e5e4] text-[10px] font-semibold uppercase tracking-wider text-[#57534e]">
                  <th className="py-2 pr-2">Feature</th>
                  <th className={`px-2 py-2 ${accent === 'RP' ? 'text-[#b45309]' : ''}`}>RP (UK)</th>
                  <th className={`pl-2 py-2 ${accent === 'GA' ? 'text-[#b45309]' : ''}`}>GA (US)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e7e5e4]">
                {KEY_RP_GA_DIFFERENCES.map((row) => (
                  <tr key={row.feature} className="hover:bg-[#f5f2eb]/60">
                    <td className="py-2 pr-2 font-semibold text-[#1c1917]">{row.feature}</td>
                    <td className="ipa-font px-2 py-2 text-[#57534e]">{row.rp}</td>
                    <td className="ipa-font pl-2 py-2 text-[#57534e]">{row.ga}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Complete 27 Wells' Lexical Sets */}
        <section className="rounded-2xl border border-[#e7e5e4] bg-[#fbf9f5] p-5 shadow-xs lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-serif text-lg font-semibold text-[#1c1917]">
                Wells&apos; 27 Lexical Sets (with ARPAbet)
              </h3>
              <p className="mt-0.5 text-xs text-[#57534e]">
                Complete cross-accent vowel reference including CLOTH, NORTH, FORCE, happY, lettER, and commA. Click any word to hear it.
              </p>
            </div>
          </div>

          <div className="mt-4 max-h-[420px] overflow-auto rounded-xl border border-[#e7e5e4]">
            <table className="w-full min-w-[560px] border-collapse text-left text-xs">
              <thead className="sticky top-0 bg-[#f5f2eb] text-[10px] font-semibold uppercase tracking-wider text-[#57534e]">
                <tr className="border-b border-[#e7e5e4]">
                  <th className="px-3 py-2">Lexical Set</th>
                  <th className={`px-2 py-2 ${accent === 'RP' ? 'text-[#b45309]' : ''}`}>RP</th>
                  <th className={`px-2 py-2 ${accent === 'GA' ? 'text-[#b45309]' : ''}`}>GA</th>
                  <th className="px-2 py-2">ARPAbet</th>
                  <th className="px-3 py-2">Examples</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e7e5e4]">
                {WELLS_LEXICAL_SETS.map((entry) => (
                  <tr key={entry.set} className="hover:bg-[#f5f2eb]/50">
                    <td className="px-3 py-2 font-semibold text-[#1c1917]">
                      {entry.set}
                      {entry.notes && (
                        <span className="block text-[10px] font-normal text-[#78716c]">
                          {entry.notes}
                        </span>
                      )}
                    </td>
                    <td className="ipa-font px-2 py-2 font-semibold text-[#b45309]">
                      /{entry.rpIpa}/
                    </td>
                    <td className="ipa-font px-2 py-2 font-semibold text-[#1c1917]">
                      /{entry.gaIpa}/
                    </td>
                    <td className="px-2 py-2 font-mono text-[11px] text-[#57534e]">
                      {entry.arpabetGa}
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex flex-wrap gap-1">
                        {entry.examples.map((word) => (
                          <AudioButton
                            key={`${entry.set}-${word}`}
                            text={word}
                            speechId={`wells-${entry.set}-${word}`}
                            label={word}
                            size="sm"
                          />
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
