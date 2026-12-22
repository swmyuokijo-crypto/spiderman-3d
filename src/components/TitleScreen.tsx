import React from 'react';
import { Play, Settings, SlidersHorizontal } from 'lucide-react';
import { SUIT_META } from '../game/types';
import type { SavedProgress, SuitId } from '../game/types';

interface TitleScreenProps {
  progress: SavedProgress;
  collectiblesTotal: number;
  suit: SuitId;
  onSelectSuit: (suit: SuitId) => void;
  onPlay: () => void;
  onOpenGraphics: () => void;
  onOpenControls: () => void;
}

const SUIT_LIST: SuitId[] = ['advanced', 'symbiote', 'miles'];

export const TitleScreen: React.FC<TitleScreenProps> = ({
  progress,
  collectiblesTotal,
  suit,
  onSelectSuit,
  onPlay,
  onOpenGraphics,
  onOpenControls,
}) => {
  const accent = SUIT_META[suit].accentHex;

  return (
    <div className="fixed inset-0 z-30 flex flex-col justify-between p-6 sm:p-10 pointer-events-none">
      {/* Measured scrim on the left side only so live 3D skyline + hero gleam cleanly on right */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(102deg, rgba(8,12,24,0.9) 0%, rgba(8,12,24,0.5) 42%, rgba(8,12,24,0.06) 100%)',
        }}
      />

      {/* Top row: saved records */}
      <div className="relative z-10 flex items-center justify-between text-xs sm:text-sm text-slate-300">
        <div className="flex items-center gap-3 font-mono-num">
          <span>Рекорд: {progress.bestScore}</span>
          <span aria-hidden="true">·</span>
          <span>Заданий: {progress.missionsCompleted}</span>
          <span aria-hidden="true">·</span>
          <span>
            Жетоны: {progress.collectiblesFound.length}/{collectiblesTotal}
          </span>
        </div>
      </div>

      {/* Main focal lockup anchored cleanly on the left third */}
      <div className="relative z-10 max-w-xl my-auto">
        <div className="flex items-center gap-3 mb-4">
          <svg className="w-13 h-13 sm:w-16 sm:h-16 shrink-0" viewBox="0 0 64 64" fill="none" aria-hidden="true">
            <circle cx="32" cy="32" r="30" fill={accent} fillOpacity="0.18" stroke={accent} strokeWidth="2.2" />
            <path
              d="M32 13 L35 23 L45 16 L40 27 L53 26 L41 34 L52 44 L39 40 L43 52 L34 42 L32 54 L30 42 L21 52 L25 40 L12 44 L23 34 L11 26 L24 27 L19 16 L29 23 Z"
              fill={accent}
            />
            <ellipse cx="32" cy="35" rx="4.5" ry="7.5" fill="#080c18" />
          </svg>
          <div>
            <div className="text-[11px] sm:text-xs font-bold tracking-[0.26em] uppercase text-slate-300 mb-0.5">
              Manhattan · Cinematic Edition
            </div>
            <h1 className="font-display text-5xl sm:text-7xl font-bold tracking-tight text-white leading-none uppercase">
              Паук
            </h1>
            <div
              className="font-display text-xl sm:text-2xl font-semibold tracking-[0.22em] uppercase mt-1"
              style={{ color: accent }}
            >
              Нью-Йорк 3D
            </div>
          </div>
        </div>

        {/* Live Suit Switcher right on Title Screen */}
        <div className="mt-6 pointer-events-auto">
          <div className="text-[11px] font-semibold tracking-wider uppercase text-slate-400 mb-2">
            Костюм героя (1 / 2 / 3)
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {SUIT_LIST.map((sId, idx) => {
              const meta = SUIT_META[sId];
              const active = suit === sId;
              return (
                <button
                  key={sId}
                  type="button"
                  onClick={() => onSelectSuit(sId)}
                  className="px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer border whitespace-nowrap"
                  style={{
                    backgroundColor: active ? meta.accentHex : 'rgba(15, 23, 42, 0.86)',
                    borderColor: active ? '#ffffff' : 'rgba(255,255,255,0.16)',
                    color: active ? '#ffffff' : '#cbd5e1',
                  }}
                >
                  <span className="font-mono-num opacity-75 mr-1.5">{idx + 1}</span>
                  <span>{meta.name}</span>
                </button>
              );
            })}
          </div>
          <div className="text-[11px] text-slate-300 mt-1.5">
            Способность [G]: <strong className="text-white">{SUIT_META[suit].abilityName}</strong>
          </div>
        </div>

        {/* Primary CTA Row */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 mt-7 pointer-events-auto">
          <button
            type="button"
            data-start="true"
            onClick={onPlay}
            className="flex items-center justify-center gap-2.5 px-8 py-3.5 rounded-lg hover:brightness-110 active:scale-[0.98] text-white font-bold text-lg shadow-lg transition-all cursor-pointer whitespace-nowrap shrink-0"
            style={{ backgroundColor: accent }}
          >
            <Play className="w-5 h-5 fill-current" />
            <span>Играть</span>
          </button>

          <button
            type="button"
            onClick={onOpenGraphics}
            className="flex items-center justify-center gap-2 px-5 py-3.5 rounded-lg bg-[#0f172a]/90 hover:bg-[#1e293b] text-slate-100 font-semibold text-sm border border-white/15 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <SlidersHorizontal className="w-4 h-4 text-slate-300" />
            <span>Графика</span>
          </button>

          <button
            type="button"
            onClick={onOpenControls}
            className="flex items-center justify-center gap-2 px-5 py-3.5 rounded-lg bg-[#0f172a]/90 hover:bg-[#1e293b] text-slate-100 font-semibold text-sm border border-white/15 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Settings className="w-4 h-4 text-slate-300" />
            <span>Управление</span>
          </button>
        </div>
      </div>

      {/* Bottom flat control hint */}
      <div className="relative z-10 text-xs sm:text-sm text-slate-300/90 flex flex-wrap items-center gap-x-3 gap-y-1">
        <span>WASD — движение</span>
        <span aria-hidden="true">·</span>
        <span>E / ЛКМ — паутина</span>
        <span aria-hidden="true">·</span>
        <span>V — паутинные крылья</span>
        <span aria-hidden="true">·</span>
        <span>G — супер</span>
        <span aria-hidden="true">·</span>
        <span>H — лечение</span>
        <span aria-hidden="true">·</span>
        <span>F — комбо</span>
        <span aria-hidden="true">·</span>
        <span>1/2/3 — костюм</span>
      </div>
    </div>
  );
};
