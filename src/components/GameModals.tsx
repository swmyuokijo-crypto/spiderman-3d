import React from 'react';
import { Home, Play, RotateCcw, Settings, SlidersHorizontal } from 'lucide-react';
import type { GameOverSnapshot } from '../game/types';

interface PauseModalProps {
  onResume: () => void;
  onOpenGraphics: () => void;
  onOpenControls: () => void;
  onRestart: () => void;
  onMainMenu: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  onResume,
  onOpenGraphics,
  onOpenControls,
  onRestart,
  onMainMenu,
}) => {
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(8, 13, 24, 0.72)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Пауза"
    >
      <div className="w-full max-w-sm rounded-xl border border-white/15 bg-[#0f172a] p-6 text-slate-100 shadow-2xl">
        <h2 className="font-display text-3xl font-bold tracking-wide text-white uppercase text-center mb-5">
          Пауза
        </h2>
        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full py-3 rounded-lg bg-red-600 hover:bg-red-500 text-white font-bold flex items-center justify-center gap-2 cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Продолжить</span>
          </button>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onOpenGraphics}
              className="py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-sm font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span>Графика</span>
            </button>
            <button
              type="button"
              onClick={onOpenControls}
              className="py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-sm font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Settings className="w-4 h-4" />
              <span>Управление</span>
            </button>
          </div>
          <button
            type="button"
            onClick={onRestart}
            className="w-full py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Начать заново</span>
          </button>
          <button
            type="button"
            onClick={onMainMenu}
            className="w-full py-2.5 rounded-lg border border-white/15 hover:bg-slate-800 text-slate-300 text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
          >
            <Home className="w-4 h-4" />
            <span>Главное меню</span>
          </button>
        </div>
      </div>
    </div>
  );
};

interface GameOverModalProps {
  snapshot: GameOverSnapshot;
  onRetry: () => void;
  onMainMenu: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({ snapshot, onRetry, onMainMenu }) => {
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(8, 13, 24, 0.8)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Конец игры"
    >
      <div className="w-full max-w-sm rounded-xl border border-red-500/35 bg-[#0f172a] p-6 text-slate-100 shadow-2xl">
        <h2 className="font-display text-3xl font-bold tracking-wide text-red-500 uppercase text-center mb-4">
          Герой повержен
        </h2>

        <div className="grid grid-cols-2 gap-3 mb-5 font-mono-num">
          <div className="bg-slate-900 rounded-lg p-3 text-center">
            <div className="text-[11px] text-slate-400">Счёт</div>
            <div className="text-xl font-bold text-white">{snapshot.score}</div>
          </div>
          <div className="bg-slate-900 rounded-lg p-3 text-center">
            <div className="text-[11px] text-slate-400">Рекорд</div>
            <div className="text-xl font-bold text-amber-400">{snapshot.bestScore}</div>
          </div>
          <div className="bg-slate-900 rounded-lg p-3 text-center">
            <div className="text-[11px] text-slate-400">Задания</div>
            <div className="text-lg font-bold text-white">{snapshot.missionsCompleted}</div>
          </div>
          <div className="bg-slate-900 rounded-lg p-3 text-center">
            <div className="text-[11px] text-slate-400">Жетоны</div>
            <div className="text-lg font-bold text-white">
              {snapshot.collectiblesFound}/{snapshot.collectiblesTotal}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            data-start="true"
            onClick={onRetry}
            className="w-full py-3 rounded-lg bg-red-600 hover:bg-red-500 text-white font-bold flex items-center justify-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Играть снова</span>
          </button>
          <button
            type="button"
            onClick={onMainMenu}
            className="w-full py-2.5 rounded-lg border border-white/15 hover:bg-slate-800 text-slate-300 text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
          >
            <Home className="w-4 h-4" />
            <span>Главное меню</span>
          </button>
        </div>
      </div>
    </div>
  );
};
