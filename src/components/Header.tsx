'use client';

import React from 'react';
import {
  BookOpen,
  Compass,
  Gauge,
  GraduationCap,
  Grid3X3,
  Keyboard,
  Volume2,
} from 'lucide-react';
import { usePhonetics } from '@/components/PhoneticsContext';

export type ActiveTab = 'consonants' | 'vowels' | 'transcription' | 'quiz';

interface HeaderProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
}

const TABS: { id: ActiveTab; label: string; shortLabel: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'consonants', label: 'Consonants Table', shortLabel: 'Consonants', icon: Grid3X3 },
  { id: 'vowels', label: 'Vowels & Diphthongs', shortLabel: 'Vowels', icon: Compass },
  { id: 'transcription', label: 'Transcription Lab', shortLabel: 'Transcribe', icon: Keyboard },
  { id: 'quiz', label: 'Quiz & Ear Lab', shortLabel: 'Quiz Lab', icon: GraduationCap },
];

export function Header({ activeTab, onTabChange }: HeaderProps) {
  const {
    accent,
    setAccent,
    rate,
    toggleRate,
    selectedVoiceName,
    audioSource,
    isSpeechSupported,
    isHeaderHidden,
    showHeader,
  } = usePhonetics();

  return (
    <header
      onFocusCapture={showHeader}
      className={`sticky top-0 z-30 border-b border-[#e7e5e4] bg-[#fbf9f5]/95 backdrop-blur-md transition-transform duration-300 ease-out will-change-transform ${
        isHeaderHidden ? '-translate-y-full pointer-events-none' : 'translate-y-0'
      }`}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Top Row: Brand + Global Accent & Speed Controls */}
        <div className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#e7e5e4] bg-[#f5f2eb] text-[#b45309] shadow-xs">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-serif text-lg font-semibold tracking-tight text-[#1c1917] sm:text-xl">
                  Phonetics Folio
                </h1>
                <span className="hidden rounded-full border border-[#d97706]/30 bg-[#d97706]/10 px-2 py-0.5 text-[11px] font-medium text-[#b45309] sm:inline-flex">
                  IPA Studio
                </span>
              </div>
              <p className="text-xs text-[#57534e]">
                English Articulatory Phonetics &amp; RP / GA Transcription
              </p>
            </div>
          </div>

          {/* Global Accent Switcher + Speed Control */}
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Accent Switcher */}
            <div
              role="group"
              aria-label="Reference Accent"
              className="inline-flex items-center rounded-xl border border-[#e7e5e4] bg-[#f5f2eb] p-1"
            >
              <button
                type="button"
                onClick={() => setAccent('RP')}
                aria-pressed={accent === 'RP'}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                  accent === 'RP'
                    ? 'bg-[#1c1917] text-[#fbf9f5] shadow-xs'
                    : 'text-[#57534e] hover:text-[#1c1917]'
                }`}
              >
                <span className="text-[11px] opacity-80">UK</span>
                <span>British (RP)</span>
              </button>
              <button
                type="button"
                onClick={() => setAccent('GA')}
                aria-pressed={accent === 'GA'}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                  accent === 'GA'
                    ? 'bg-[#b45309] text-[#fbf9f5] shadow-xs'
                    : 'text-[#57534e] hover:text-[#1c1917]'
                }`}
              >
                <span className="text-[11px] opacity-80">US</span>
                <span>American (GA)</span>
              </button>
            </div>

            {/* Speed Toggle */}
            <button
              type="button"
              onClick={toggleRate}
              title="Toggle speech playback speed between Normal (1.0x) and Slow (0.7x)"
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-all ${
                rate === 0.7
                  ? 'border-[#d97706] bg-[#d97706]/12 text-[#b45309]'
                  : 'border-[#e7e5e4] bg-[#f5f2eb] text-[#1c1917] hover:border-[#d6d3d1]'
              }`}
            >
              <Gauge className="h-3.5 w-3.5" />
              <span>{rate === 1.0 ? '1.0x Normal' : '0.7x Slow'}</span>
            </button>

            {/* Voice Badge (desktop) */}
            <div
              className="hidden items-center gap-1.5 rounded-xl border border-[#e7e5e4] bg-[#fbf9f5] px-2.5 py-2 text-[11px] text-[#57534e] xl:inline-flex"
              title={isSpeechSupported ? `Audio Engine: ${selectedVoiceName}` : 'Audio playback unavailable'}
            >
              <Volume2 className="h-3.5 w-3.5 text-[#d97706]" />
              <span className="max-w-[160px] truncate">
                {isSpeechSupported
                  ? `${accent === 'RP' ? 'UK' : 'US'} · ${
                      audioSource === 'phoneme'
                        ? 'Phoneme Studio'
                        : audioSource === 'custom'
                          ? 'Custom Studio'
                          : audioSource === 'studio'
                            ? 'Studio Audio'
                            : 'Browser TTS'
                    }`
                  : 'No Audio'}
              </span>
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav aria-label="Study Modules" className="-mb-px flex gap-1 overflow-x-auto pb-0.5">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onTabChange(tab.id)}
                className={`group relative flex shrink-0 items-center gap-2 border-b-2 px-3.5 py-2.5 text-sm font-medium transition-colors sm:px-4 ${
                  isActive
                    ? 'border-[#d97706] text-[#1c1917]'
                    : 'border-transparent text-[#57534e] hover:border-[#d6d3d1] hover:text-[#1c1917]'
                }`}
              >
                <Icon
                  className={`h-4 w-4 transition-colors ${
                    isActive ? 'text-[#d97706]' : 'text-[#78716c] group-hover:text-[#1c1917]'
                  }`}
                />
                <span className="hidden sm:inline">{tab.label}</span>
                <span className="sm:hidden">{tab.shortLabel}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
