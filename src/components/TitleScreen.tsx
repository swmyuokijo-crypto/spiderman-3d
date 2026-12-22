import React from 'react';
import { Play, Settings, SlidersHorizontal } from 'lucide-react';
import type { SavedProgress } from '../game/types';

interface TitleScreenProps {
  progress: SavedProgress;
  collectiblesTotal: number;
  onPlay: () => void;
  onOpenGraphics: () => void;
  onOpenControls: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  progress,
  collectiblesTotal,
  onPlay,
  onOpenGraphics,
  onOpenControls,
}) => {
  return (
    <div className="fixed inset-0 z-30 flex flex-col justify-between p-6 sm:p-10 pointer-events-none">
      {/* Measured scrim on the left side only so live 3D skyline gleams cleanly on right */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(100deg, rgba(8,13,24,0.88) 0%, rgba(8,13,24,0.52) 44%, rgba(8,13,24,0.12) 100%)',
        }}
      />

      {/* Top row: subtle saved record metadata */}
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
          <svg className="w-12 h-12 sm:w-14 sm:h-14 shrink-0" viewBox="0 0 64 64" fill="none" aria-hidden="true">
            <circle cx="32" cy="32" r="30" fill="#dc2626" fillOpacity="0.16" stroke="#ef4444" strokeWidth="2" />
            <path
              d="M32 14 L35 24 L44 17 L40 28 L52 27 L41 34 L51 44 L39 40 L43 52 L34 42 L32 54 L30 42 L21 52 L25 40 L13 44 L23 34 L12 27 L24 28 L20 17 L29 24 Z"
              fill="#ef4444"
            />
            <ellipse cx="32" cy="35" rx="4.5" ry="7.5" fill="#080d18" />
          </svg>
          <div>
            <h1 className="font-display text-5xl sm:text-7xl font-bold tracking-tight text-white leading-none uppercase">
              Паук
            </h1>
            <div className="font-display text-xl sm:text-2xl font-semibold tracking-[0.2em] text-red-500 uppercase mt-1">
              Нью-Йорк 3D
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 mt-8 pointer-events-auto">
          <button
            type="button"
            data-start="true"
            onClick={onPlay}
            className="flex items-center justify-center gap-2.5 px-8 py-3.5 rounded-lg bg-red-600 hover:bg-red-500 active:scale-[0.98] text-white font-bold text-lg shadow-lg transition-all cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400"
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

      {/* Bottom single-line flat control hint */}
      <div className="relative z-10 text-xs sm:text-sm text-slate-300/90 flex flex-wrap items-center gap-x-3 gap-y-1">
        <span>WASD — движение</span>
        <span aria-hidden="true">·</span>
        <span>Space — прыжок</span>
        <span aria-hidden="true">·</span>
        <span>E / ЛКМ — паутина</span>
        <span aria-hidden="true">·</span>
        <span>Q / ПКМ — рывок</span>
        <span aria-hidden="true">·</span>
        <span>F — бой</span>
        <span aria-hidden="true">·</span>
        <span>C — уворот</span>
        <span aria-hidden="true">·</span>
        <span>Shift — ускорение</span>
      </div>
    </div>
  );
};
