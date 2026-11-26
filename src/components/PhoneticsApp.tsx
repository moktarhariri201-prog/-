'use client';

import React, { useState } from 'react';
import { PhoneticsProvider } from '@/components/PhoneticsContext';
import { Header, type ActiveTab } from '@/components/Header';
import { ConsonantsModule } from '@/components/ConsonantsModule';
import { VowelsModule } from '@/components/VowelsModule';
import { TranscriptionModule } from '@/components/TranscriptionModule';
import { QuizLabModule } from '@/components/QuizLabModule';
import { ServiceWorkerRegistrar } from '@/components/ServiceWorkerRegistrar';

export function PhoneticsApp() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('consonants');

  return (
    <PhoneticsProvider>
      <ServiceWorkerRegistrar />
      <div className="min-h-screen flex flex-col bg-[#fbf9f5] text-[#1c1917]">
        <Header activeTab={activeTab} onTabChange={setActiveTab} />

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          <div key={activeTab} className="animate-fadeIn">
            {activeTab === 'consonants' && <ConsonantsModule />}
            {activeTab === 'vowels' && <VowelsModule />}
            {activeTab === 'transcription' && <TranscriptionModule />}
            {activeTab === 'quiz' && <QuizLabModule />}
          </div>
        </main>

        <footer className="border-t border-[#e7e5e4] bg-[#f5f2eb]/70 py-4 text-center text-xs text-[#57534e]">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <span>
              Phonetics Folio · International Phonetic Alphabet (IPA) Study Studio
            </span>
            <span>
              Supports British Received Pronunciation (RP) &amp; General American (GA) · Offline PWA Ready
            </span>
          </div>
        </footer>
      </div>
    </PhoneticsProvider>
  );
}
