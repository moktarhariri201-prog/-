'use client';

import React from 'react';
import { Volume2, Gauge } from 'lucide-react';
import { usePhonetics } from '@/components/PhoneticsContext';
import type { Accent } from '@/data/phoneticsData';

interface AudioButtonProps {
  text: string;
  audioUrl?: string;
  speechId?: string;
  label?: string;
  accentOverride?: Accent;
  size?: 'sm' | 'md' | 'lg';
  variant?: 'primary' | 'secondary' | 'ghost';
  showSpeedToggle?: boolean;
  className?: string;
}

export function AudioButton({
  text,
  audioUrl,
  speechId,
  label,
  accentOverride,
  size = 'md',
  variant = 'secondary',
  showSpeedToggle = false,
  className = '',
}: AudioButtonProps) {
  const { accent, rate, toggleRate, speak, isSpeaking, activeSpeechId } = usePhonetics();
  const id = speechId ?? `${accentOverride ?? accent}-${text}`;
  const isThisPlaying = isSpeaking && activeSpeechId === id;

  const sizeClasses =
    size === 'sm'
      ? 'px-2.5 py-1 text-xs gap-1.5 rounded-lg'
      : size === 'lg'
        ? 'px-4 py-2.5 text-sm gap-2 rounded-xl'
        : 'px-3 py-1.5 text-xs gap-1.5 rounded-xl';

  const variantClasses =
    variant === 'primary'
      ? 'bg-[#1c1917] text-[#fbf9f5] hover:bg-[#292524] border border-[#1c1917]'
      : variant === 'ghost'
        ? 'bg-transparent text-[#57534e] hover:bg-[#f5f2eb] hover:text-[#1c1917] border border-transparent'
        : 'bg-[#fbf9f5] text-[#1c1917] hover:border-[#d97706] hover:text-[#b45309] border border-[#e7e5e4]';

  return (
    <div className={`inline-flex items-center gap-1.5 ${className}`}>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          speak(text, { accent: accentOverride ?? accent, rate, id, audioUrl });
        }}
        title={`Pronounce "${text}" (${accentOverride ?? accent} at ${rate}x)`}
        className={`inline-flex items-center font-medium transition-all ${sizeClasses} ${variantClasses} ${
          isThisPlaying ? 'ring-2 ring-[#d97706]/50 border-[#d97706]' : ''
        }`}
      >
        <Volume2 className={`h-3.5 w-3.5 shrink-0 ${isThisPlaying ? 'animate-pulse text-[#d97706]' : ''}`} />
        {label && <span>{label}</span>}
      </button>

      {showSpeedToggle && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            toggleRate();
          }}
          title="Toggle playback speed (1.0x / 0.7x)"
          className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition-colors ${
            rate === 0.7
              ? 'border-[#d97706] bg-[#d97706]/12 text-[#b45309]'
              : 'border-[#e7e5e4] bg-[#fbf9f5] text-[#57534e] hover:text-[#1c1917]'
          }`}
        >
          <Gauge className="h-3 w-3" />
          <span>{rate === 1.0 ? '1.0x' : '0.7x'}</span>
        </button>
      )}
    </div>
  );
}
