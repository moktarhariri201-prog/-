'use client';

import React, { useMemo, useState } from 'react';
import { Info, Layers, Mic, Wind, Sparkles } from 'lucide-react';
import {
  ALLOPHONES_AND_RULES,
  CONSONANTS,
  MANNERS_OF_ARTICULATION,
  PHONEME_INVENTORY_STATS,
  PLACES_OF_ARTICULATION,
  type ConsonantPhoneme,
  type MannerOfArticulation,
  type PlaceOfArticulation,
} from '@/data/phoneticsData';
import { usePhonetics } from '@/components/PhoneticsContext';
import { AudioButton } from '@/components/AudioButton';

export function ConsonantsModule() {
  const { accent, rate, speak, isHeaderHidden } = usePhonetics();
  const [selectedId, setSelectedId] = useState<string>('tsh');
  const [voicingFilter, setVoicingFilter] = useState<'All' | 'Voiceless' | 'Voiced'>('All');

  const selectedConsonant = useMemo(
    () => CONSONANTS.find((c) => c.id === selectedId) ?? CONSONANTS[0],
    [selectedId]
  );

  const cellMap = useMemo(() => {
    const map = new Map<string, { voiceless?: ConsonantPhoneme; voiced?: ConsonantPhoneme }>();
    for (const phoneme of CONSONANTS) {
      const key = `${phoneme.manner}::${phoneme.place}`;
      const existing = map.get(key) ?? {};
      if (phoneme.voicing === 'Voiceless') {
        existing.voiceless = phoneme;
      } else {
        existing.voiced = phoneme;
      }
      map.set(key, existing);
    }
    return map;
  }, []);

  const handleSelectPhoneme = (phoneme: ConsonantPhoneme) => {
    setSelectedId(phoneme.id);
    speak(phoneme.audioCueWord, {
      accent,
      rate,
      id: `consonant-${phoneme.id}`,
      audioUrl: phoneme.audioFile,
    });
  };

  const renderCellButton = (phoneme: ConsonantPhoneme | undefined, side: 'left' | 'right') => {
    if (!phoneme) {
      return (
        <div
          aria-hidden="true"
          className={`flex h-12 items-center justify-center rounded-lg border border-dashed border-[#e7e5e4]/70 bg-[#fbf9f5]/40 text-xs text-[#a8a29e] ${
            side === 'left' ? 'col-start-1' : 'col-start-2'
          }`}
        >
          ·
        </div>
      );
    }

    const isSelected = phoneme.id === selectedConsonant.id;
    const isDimmed = voicingFilter !== 'All' && phoneme.voicing !== voicingFilter;
    const isVoiceless = phoneme.voicing === 'Voiceless';

    return (
      <button
        type="button"
        onClick={() => handleSelectPhoneme(phoneme)}
        title={`${phoneme.label} — click to inspect & hear "${phoneme.audioCueWord}"`}
        className={`group relative flex h-12 flex-col items-center justify-center rounded-lg border transition-all ${
          side === 'left' ? 'col-start-1' : 'col-start-2'
        } ${
          isSelected
            ? 'border-[#d97706] bg-[#d97706]/14 text-[#1c1917] shadow-xs ring-1 ring-[#d97706]'
            : isVoiceless
              ? 'border-[#e7e5e4] bg-[#fbf9f5] text-[#1c1917] hover:border-[#d97706]/60 hover:bg-[#fffbeb]'
              : 'border-[#e5ddd0] bg-[#f5f2eb] text-[#1c1917] hover:border-[#b45309]/60 hover:bg-[#fef3c7]/50'
        } ${isDimmed ? 'opacity-30' : 'opacity-100'}`}
      >
        <span className="ipa-font text-lg font-semibold leading-none tracking-tight">
          {phoneme.symbol}
        </span>
        <span
          className={`mt-1 rounded px-1 text-[9px] font-semibold uppercase tracking-wider ${
            isVoiceless
              ? 'bg-[#e7e5e4]/80 text-[#57534e]'
              : 'bg-[#d97706]/15 text-[#b45309]'
          }`}
        >
          {isVoiceless ? 'vl' : 'vd'}
        </span>
      </button>
    );
  };

  return (
    <div className="space-y-6">
      {/* Section Header & Legend */}
      <div className="flex flex-col gap-4 rounded-2xl border border-[#e7e5e4] bg-[#f5f2eb] p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-serif text-xl font-semibold text-[#1c1917]">
            Pulmonic Consonants Matrix (24 English Phonemes)
          </h2>
          <p className="mt-1 text-sm text-[#57534e]">
            Conventional IPA layout: <strong className="font-medium text-[#1c1917]">Voiceless (vl)</strong> appears on the left of each cell and{' '}
            <strong className="font-medium text-[#b45309]">Voiced (vd)</strong> on the right. Select any symbol to inspect articulation and hear{' '}
            <span className="font-medium text-[#1c1917]">{accent === 'RP' ? 'British (RP)' : 'American (GA)'}</span> audio.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-1.5 rounded-xl border border-[#e7e5e4] bg-[#fbf9f5] p-1">
          {(['All', 'Voiceless', 'Voiced'] as const).map((filter) => (
            <button
              key={filter}
              type="button"
              onClick={() => setVoicingFilter(filter)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                voicingFilter === filter
                  ? 'bg-[#1c1917] text-[#fbf9f5]'
                  : 'text-[#57534e] hover:text-[#1c1917]'
              }`}
            >
              {filter}
            </button>
          ))}
        </div>
      </div>

      {/* Main Split: Matrix + Articulation Inspector */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Matrix Card */}
        <div className="xl:col-span-7 2xl:col-span-8">
          <div className="overflow-x-auto rounded-2xl border border-[#e7e5e4] bg-[#fbf9f5] shadow-xs">
            <table className="w-full min-w-[760px] border-collapse text-left">
              <thead>
                <tr className="border-b border-[#e7e5e4] bg-[#f5f2eb]/80">
                  <th className="sticky left-0 z-10 w-36 border-r border-[#e7e5e4] bg-[#f5f2eb] px-3 py-3 text-[11px] font-semibold uppercase tracking-wider text-[#57534e]">
                    Manner \ Place
                  </th>
                  {PLACES_OF_ARTICULATION.map((place: PlaceOfArticulation) => (
                    <th
                      key={place}
                      className="px-2 py-3 text-center text-[11px] font-semibold uppercase tracking-wider text-[#1c1917]"
                    >
                      {place}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e7e5e4]">
                {MANNERS_OF_ARTICULATION.map((manner: MannerOfArticulation) => (
                  <tr key={manner} className="hover:bg-[#f5f2eb]/35">
                    <th className="sticky left-0 z-10 border-r border-[#e7e5e4] bg-[#fbf9f5] px-3 py-2.5 text-xs font-semibold text-[#1c1917]">
                      {manner}
                    </th>
                    {PLACES_OF_ARTICULATION.map((place: PlaceOfArticulation) => {
                      const pair = cellMap.get(`${manner}::${place}`);
                      const hasAny = Boolean(pair?.voiceless || pair?.voiced);

                      return (
                        <td key={`${manner}-${place}`} className="p-1.5 align-middle">
                          {hasAny ? (
                            <div className="grid grid-cols-2 gap-1">
                              {renderCellButton(pair?.voiceless, 'left')}
                              {renderCellButton(pair?.voiced, 'right')}
                            </div>
                          ) : (
                            <div className="flex h-12 items-center justify-center rounded-lg bg-[#f5f2eb]/30 text-xs text-[#d6d3d1]">
                              —
                            </div>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-[#57534e]">
            <span>
              Note: <span className="ipa-font font-semibold text-[#1c1917]">/w/</span> is co-articulated as a{' '}
              <strong className="font-medium text-[#1c1917]">Labial-velar</strong> approximant (lips rounded + tongue dorsum raised toward velum).
            </span>
            <span className="text-[11px]">Click any cell to hear &amp; inspect</span>
          </div>
        </div>

        {/* Articulation Inspector Panel */}
        <aside className="xl:col-span-5 2xl:col-span-4">
          <div
            className={`sticky rounded-2xl border border-[#e7e5e4] bg-[#f5f2eb] p-5 shadow-xs transition-[top] duration-300 ease-out sm:p-6 ${
              isHeaderHidden ? 'top-6' : 'top-32'
            }`}
          >
            {/* Inspector Header */}
            <div className="flex items-start justify-between gap-4 border-b border-[#e7e5e4] pb-4">
              <div className="flex items-center gap-4">
                <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border border-[#d97706]/35 bg-[#fbf9f5] shadow-xs">
                  <span className="ipa-font text-4xl font-semibold text-[#b45309]">
                    /{selectedConsonant.symbol}/
                  </span>
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        selectedConsonant.voicing === 'Voiceless'
                          ? 'bg-[#e7e5e4] text-[#44403c]'
                          : 'bg-[#d97706]/15 text-[#b45309]'
                      }`}
                    >
                      {selectedConsonant.voicing}
                    </span>
                    <span className="inline-flex items-center rounded-full border border-[#e7e5e4] bg-[#fbf9f5] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#57534e]">
                      ARPAbet: {selectedConsonant.arpabet}
                    </span>
                  </div>
                  <h3 className="mt-1.5 font-serif text-lg font-semibold leading-snug text-[#1c1917]">
                    {selectedConsonant.label}
                  </h3>
                  {selectedConsonant.placeNote && (
                    <p className="mt-0.5 text-xs text-[#b45309]">{selectedConsonant.placeNote}</p>
                  )}
                </div>
              </div>
            </div>

            {/* Audio Control Bar */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#e7e5e4] bg-[#fbf9f5] px-3.5 py-2.5">
              <AudioButton
                text={selectedConsonant.audioCueWord}
                audioUrl={selectedConsonant.audioFile}
                speechId={`inspector-phoneme-${selectedConsonant.id}`}
                label={`Phoneme /${selectedConsonant.symbol}/`}
                variant="primary"
                size="sm"
              />
              <AudioButton
                text={selectedConsonant.audioCueWord}
                speechId={`inspector-word-${selectedConsonant.id}`}
                label={`Word "${selectedConsonant.audioCueWord}"`}
                variant="secondary"
                size="sm"
                showSpeedToggle
              />
            </div>

            {/* Physical Articulation Guide */}
            <div className="mt-5 space-y-3">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-[#57534e]">
                Step-by-Step Physical Articulation
              </h4>

              <div className="rounded-xl border border-[#e7e5e4] bg-[#fbf9f5] p-3.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#1c1917]">
                  <Mic className="h-3.5 w-3.5 text-[#d97706]" />
                  <span>1. Vocal Folds (Voicing)</span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#57534e]">
                  {selectedConsonant.articulation.vocalFolds}
                </p>
              </div>

              <div className="rounded-xl border border-[#e7e5e4] bg-[#fbf9f5] p-3.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#1c1917]">
                  <Layers className="h-3.5 w-3.5 text-[#d97706]" />
                  <span>2. Articulators (Place)</span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#57534e]">
                  {selectedConsonant.articulation.articulators}
                </p>
              </div>

              <div className="rounded-xl border border-[#e7e5e4] bg-[#fbf9f5] p-3.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#1c1917]">
                  <Wind className="h-3.5 w-3.5 text-[#d97706]" />
                  <span>3. Airstream Release (Manner)</span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#57534e]">
                  {selectedConsonant.articulation.airflow}
                </p>
              </div>

              <div className="rounded-xl border border-[#d97706]/25 bg-[#fffbeb]/70 p-3.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#b45309]">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Allophones &amp; RP / GA Notes</span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#57534e]">
                  {selectedConsonant.allophonesNote}
                </p>
              </div>
            </div>

            {/* 3 Positional Examples */}
            <div className="mt-5">
              <div className="mb-2.5 flex items-center justify-between">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[#57534e]">
                  Positional Examples (RP vs. GA)
                </h4>
                <span className="inline-flex items-center gap-1 text-[11px] text-[#57534e]">
                  <Info className="h-3 w-3 text-[#d97706]" />
                  Active: {accent}
                </span>
              </div>

              <div className="space-y-2">
                {selectedConsonant.examples.map((ex) => {
                  const isPlayable = ex.rp !== 'N/A';
                  return (
                    <div
                      key={ex.position}
                      className="flex items-center justify-between gap-3 rounded-xl border border-[#e7e5e4] bg-[#fbf9f5] px-3.5 py-2.5"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="rounded bg-[#f5f2eb] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#57534e]">
                            {ex.position}
                          </span>
                          <span className="truncate text-sm font-semibold text-[#1c1917]">
                            {ex.word}
                          </span>
                        </div>
                        {isPlayable ? (
                          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs">
                            <span
                              className={`ipa-font ${
                                accent === 'RP'
                                  ? 'font-semibold text-[#b45309]'
                                  : 'text-[#57534e]'
                              }`}
                            >
                              RP {ex.rp}
                            </span>
                            <span
                              className={`ipa-font ${
                                accent === 'GA'
                                  ? 'font-semibold text-[#b45309]'
                                  : 'text-[#57534e]'
                              }`}
                            >
                              GA {ex.ga}
                            </span>
                          </div>
                        ) : (
                          <p className="mt-1 text-[11px] italic text-[#78716c]">{ex.note}</p>
                        )}
                      </div>

                      {isPlayable && (
                        <AudioButton
                          text={ex.word}
                          speechId={`ex-${selectedConsonant.id}-${ex.position}`}
                          size="sm"
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </aside>
      </div>

      {/* Phoneme Inventory & Allophonic Rules Reference */}
      <section className="rounded-2xl border border-[#e7e5e4] bg-[#f5f2eb] p-5 shadow-xs sm:p-6">
        <div className="flex flex-col gap-3 border-b border-[#e7e5e4] pb-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h3 className="font-serif text-lg font-semibold text-[#1c1917]">
              English Phoneme Inventory &amp; Core Allophonic Rules
            </h3>
            <p className="mt-0.5 text-xs text-[#57534e]">
              Broad inventory totals and key contextual realization rules across British (RP) and General American (GA).
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="rounded-xl border border-[#e7e5e4] bg-[#fbf9f5] px-3 py-1.5 font-medium text-[#1c1917]">
              <strong className="text-[#b45309]">RP ({PHONEME_INVENTORY_STATS.RP.total}):</strong>{' '}
              {PHONEME_INVENTORY_STATS.RP.summary}
            </span>
            <span className="rounded-xl border border-[#e7e5e4] bg-[#fbf9f5] px-3 py-1.5 font-medium text-[#1c1917]">
              <strong className="text-[#b45309]">GA ({PHONEME_INVENTORY_STATS.GA.totalWithoutRSequences}):</strong>{' '}
              {PHONEME_INVENTORY_STATS.GA.summary}
            </span>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
          {ALLOPHONES_AND_RULES.map((rule) => (
            <div
              key={rule.id}
              className="rounded-xl border border-[#e7e5e4] bg-[#fbf9f5] p-3.5"
            >
              <h4 className="text-xs font-semibold text-[#1c1917]">{rule.title}</h4>
              <p className="mt-1 text-xs leading-relaxed text-[#57534e]">{rule.summary}</p>
            </div>
          ))}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#d97706]/25 bg-[#fffbeb]/70 px-4 py-2.5 text-xs text-[#57534e]">
          <div>
            <strong className="text-[#1c1917]">
              Marginal Consonant <span className="ipa-font text-[#b45309]">/{PHONEME_INVENTORY_STATS.optionalVoicelessWh.symbol}/</span> ({PHONEME_INVENTORY_STATS.optionalVoicelessWh.label}):
            </strong>{' '}
            {PHONEME_INVENTORY_STATS.optionalVoicelessWh.note}
          </div>
          <div className="flex items-center gap-1.5">
            {PHONEME_INVENTORY_STATS.optionalVoicelessWh.examples.map((w) => (
              <AudioButton key={w} text={w} speechId={`wh-${w}`} label={w} size="sm" />
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
