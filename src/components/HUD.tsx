import React, { useEffect, useRef } from 'react';
import { CloudRain, Pause, Sun, Volume2, VolumeX } from 'lucide-react';
import type { HudSnapshot } from '../game/types';

interface HUDProps {
  hud: HudSnapshot;
  muted: boolean;
  onMinimapCanvasReady: (canvas: HTMLCanvasElement | null) => void;
  onToggleMute: () => void;
  onTogglePause: () => void;
  onCycleTime: () => void;
  onCycleWeather: () => void;
  showDesktopHint: boolean;
}

const WEATHER_LABELS = {
  clear: 'Ясно',
  rain: 'Дождь',
  fog: 'Туман',
  storm: 'Гроза',
};

export const HUD: React.FC<HUDProps> = ({
  hud,
  muted,
  onMinimapCanvasReady,
  onToggleMute,
  onTogglePause,
  onCycleTime,
  onCycleWeather,
  showDesktopHint,
}) => {
  const minimapRef = useRef<HTMLCanvasElement | null>(null);
  const ghostHpRef = useRef<number>(hud.hp);

  useEffect(() => {
    onMinimapCanvasReady(minimapRef.current);
    return () => onMinimapCanvasReady(null);
  }, [onMinimapCanvasReady]);

  // Smooth trailing damage ghost bar
  if (hud.hp >= ghostHpRef.current) {
    ghostHpRef.current = hud.hp;
  } else {
    ghostHpRef.current = Math.max(hud.hp, ghostHpRef.current - 2.2);
  }

  const hpPct = Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100));
  const ghostPct = Math.max(hpPct, Math.min(100, (ghostHpRef.current / hud.maxHp) * 100));
  const stamPct = Math.max(0, Math.min(100, (hud.stamina / hud.maxStamina) * 100));

  return (
    <div className="fixed inset-0 z-20 pointer-events-none overflow-hidden">
      {/* Low-HP danger vignette */}
      {hud.hp <= 30 && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            boxShadow: `inset 0 0 120px rgba(220, 38, 38, ${0.42 - (hud.hp / 30) * 0.2})`,
          }}
        />
      )}

      {/* World-space projected Web Anchor Lock Diamond */}
      {hud.hasWebAnchor && !hud.isSwinging && (
        <div
          className="fixed -translate-x-1/2 -translate-y-1/2 pointer-events-none"
          style={{
            left: `${Math.max(8, Math.min(92, hud.anchorScreenX * 100))}%`,
            top: `${Math.max(8, Math.min(82, hud.anchorScreenY * 100))}%`,
          }}
        >
          <div className="w-7 h-7 border-2 border-red-400 rotate-45 flex items-center justify-center">
            <div className="w-2 h-2 bg-white" />
          </div>
          <div className="text-[10px] font-mono-num text-white text-center mt-1 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
            {hud.anchorDistance}м
          </div>
        </div>
      )}

      {/* Top-Left: Health, Stamina, Speed & District */}
      <div className="absolute top-3 left-3 sm:top-4 sm:left-4 flex flex-col gap-1.5 sm:gap-2 max-w-[162px] sm:max-w-[230px]">
        <div
          className="px-2.5 py-2 sm:px-3.5 sm:py-2.5 rounded-lg border border-white/10"
          style={{ backgroundColor: 'rgba(8, 13, 24, 0.8)' }}
        >
          <div className="flex items-baseline justify-between mb-1">
            <span className="text-[10px] sm:text-[11px] font-semibold tracking-wider text-slate-300 uppercase">Здоровье</span>
            <span className="font-mono-num text-xs sm:text-sm font-bold text-white">{hud.hp}</span>
          </div>
          <div className="relative h-2 sm:h-2.5 w-32 sm:w-44 bg-slate-800 rounded-sm overflow-hidden">
            <div
              className="absolute inset-y-0 left-0 bg-amber-400/75 transition-transform duration-300 origin-left"
              style={{ transform: `scaleX(${ghostPct / 100})`, width: '100%' }}
            />
            <div
              className="absolute inset-y-0 left-0 transition-transform duration-100 origin-left"
              style={{
                backgroundColor: hud.hp <= 30 ? '#ef4444' : '#dc2626',
                transform: `scaleX(${hpPct / 100})`,
                width: '100%',
              }}
            />
          </div>

          <div className="relative h-1.5 w-32 sm:w-44 bg-slate-800 rounded-sm overflow-hidden mt-1.5 sm:mt-2">
            <div
              className="absolute inset-y-0 left-0 bg-sky-400 transition-transform duration-75 origin-left"
              style={{ transform: `scaleX(${stamPct / 100})`, width: '100%' }}
            />
          </div>

          <div className="flex items-center justify-between mt-1.5 sm:mt-2 text-[10px] sm:text-xs text-slate-300 font-mono-num">
            <span>{hud.speedKmh} км/ч</span>
            <span>{hud.altitudeM} м</span>
            {hud.combo > 1 && <span className="text-amber-400 font-bold">x{hud.combo}</span>}
          </div>
        </div>

        <div className="text-[11px] text-slate-200/90 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] px-1 flex items-center gap-2">
          <span>{hud.districtName}</span>
          {hud.isSwinging && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-red-400 font-semibold">Паутина</span>
            </>
          )}
          {hud.isWallRunning && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-sky-300 font-semibold">Бег по стене</span>
            </>
          )}
          {hud.isCeilingHanging && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-sky-300 font-semibold">Потолок</span>
            </>
          )}
        </div>

        {/* Compact mobile mission badge (hidden on sm+ where top-center strip renders) */}
        {hud.activeMission && (
          <div
            className="sm:hidden px-3 py-1.5 rounded-lg border border-white/10 text-xs text-white"
            style={{ backgroundColor: 'rgba(8, 13, 24, 0.8)' }}
          >
            <span className="font-bold">{hud.activeMission.title}</span>{' '}
            <span className="font-mono-num text-red-400">
              {hud.activeMission.progress}/{hud.activeMission.target}
            </span>
          </div>
        )}
      </div>

      {/* Top-Center: Active Mission & Score Strip */}
      <div className="absolute top-4 left-1/2 -translate-x-1/2 hidden sm:flex flex-col items-center gap-1.5 max-w-md">
        {hud.activeMission && (
          <div
            className="px-4 py-2 rounded-lg border border-white/10 text-center"
            style={{ backgroundColor: 'rgba(8, 13, 24, 0.8)' }}
          >
            <div className="flex items-center justify-center gap-2.5 text-sm font-bold text-white">
              <span>{hud.activeMission.title}</span>
              <span className="font-mono-num text-red-400">
                {hud.activeMission.progress}/{hud.activeMission.target}
              </span>
              {hud.activeMission.timer !== undefined && (
                <span className="font-mono-num text-amber-300 text-xs">
                  {Math.ceil(hud.activeMission.timer)}с
                </span>
              )}
            </div>
            <div className="text-[11px] text-slate-300 mt-0.5">{hud.activeMission.subtitle}</div>
          </div>
        )}

        {hud.toastText && (
          <div
            className="px-3.5 py-1.5 rounded-md text-xs font-semibold border"
            style={{
              backgroundColor:
                hud.toastKind === 'success'
                  ? 'rgba(20, 83, 45, 0.9)'
                  : hud.toastKind === 'danger'
                    ? 'rgba(127, 29, 29, 0.9)'
                    : 'rgba(15, 23, 42, 0.88)',
              borderColor:
                hud.toastKind === 'success'
                  ? 'rgba(74, 222, 128, 0.4)'
                  : hud.toastKind === 'danger'
                    ? 'rgba(248, 113, 113, 0.4)'
                    : 'rgba(255, 255, 255, 0.16)',
            }}
          >
            {hud.toastText}
          </div>
        )}
      </div>

      {/* Top-Right: City Minimap + Mission Counter + Utility Controls */}
      <div className="absolute top-3 right-3 sm:top-4 sm:right-4 flex flex-col items-end gap-1.5 sm:gap-2">
        <div className="flex items-center gap-1 sm:gap-1.5 pointer-events-auto">
          <button
            type="button"
            tabIndex={-1}
            title="Время суток (T)"
            aria-label="Сменить время суток"
            onClick={(e) => {
              e.currentTarget.blur();
              onCycleTime();
            }}
            className="h-8 sm:h-9 px-2 sm:px-2.5 rounded-lg border border-white/15 flex items-center gap-1 text-xs font-mono-num text-slate-100 cursor-pointer hover:bg-slate-800"
            style={{ backgroundColor: 'rgba(8, 13, 24, 0.82)' }}
          >
            <Sun className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden sm:inline">{hud.timeLabel}</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            title="Погода (Y)"
            aria-label="Сменить погоду"
            onClick={(e) => {
              e.currentTarget.blur();
              onCycleWeather();
            }}
            className="h-8 sm:h-9 px-2 sm:px-2.5 rounded-lg border border-white/15 flex items-center gap-1.5 text-xs text-slate-100 cursor-pointer hover:bg-slate-800"
            style={{ backgroundColor: 'rgba(8, 13, 24, 0.82)' }}
          >
            <CloudRain className="w-3.5 h-3.5 text-sky-400" />
            <span className="hidden md:inline">{WEATHER_LABELS[hud.weather]}</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            title="Звук (M)"
            aria-label={muted ? 'Включить звук' : 'Выключить звук'}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg border border-white/15 flex items-center justify-center text-slate-100 cursor-pointer hover:bg-slate-800"
            style={{ backgroundColor: 'rgba(8, 13, 24, 0.82)' }}
          >
            {muted ? <VolumeX className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-400" /> : <Volume2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />}
          </button>

          <button
            type="button"
            tabIndex={-1}
            title="Пауза (Esc)"
            aria-label="Пауза"
            onClick={(e) => {
              e.currentTarget.blur();
              onTogglePause();
            }}
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg border border-white/15 flex items-center justify-center text-slate-100 cursor-pointer hover:bg-slate-800"
            style={{ backgroundColor: 'rgba(8, 13, 24, 0.82)' }}
          >
            <Pause className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>
        </div>

        {/* Live circular city minimap */}
        <div
          className="relative w-24 h-24 sm:w-[124px] sm:h-[124px] rounded-full border-2 border-red-500/60 overflow-hidden shadow-lg"
          style={{ backgroundColor: '#0c1626' }}
        >
          <canvas ref={minimapRef} width={124} height={124} className="block w-full h-full" />
        </div>

        {/* Mission & Score counters */}
        <div
          className="px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-lg border border-white/10 text-right font-mono-num text-[10px] sm:text-xs text-slate-200"
          style={{ backgroundColor: 'rgba(8, 13, 24, 0.8)' }}
        >
          <div>
            Счёт: <strong className="text-white">{hud.score}</strong>
          </div>
          <div className="text-[10px] sm:text-[11px] text-slate-300 mt-0.5">
            Заданий: {hud.missionsCompleted} · Жетоны: {hud.collectiblesFound}/{hud.collectiblesTotal}
          </div>
        </div>
      </div>

      {/* Center subtle aim dot */}
      <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-white/55 pointer-events-none" />

      {/* Desktop bottom control hint with high-contrast backing */}
      {showDesktopHint && (
        <div
          className="hidden sm:flex fixed bottom-3 left-1/2 -translate-x-1/2 items-center gap-3 text-[11px] text-slate-200 px-4 py-1.5 rounded-md border border-white/10 whitespace-nowrap"
          style={{ backgroundColor: 'rgba(8, 13, 24, 0.72)' }}
        >
          <span>WASD движение</span>
          <span aria-hidden="true">·</span>
          <span>Мышь (тянуть) камера</span>
          <span aria-hidden="true">·</span>
          <span>E / ЛКМ паутина</span>
          <span aria-hidden="true">·</span>
          <span>Q рывок</span>
          <span aria-hidden="true">·</span>
          <span>Space прыжок</span>
          <span aria-hidden="true">·</span>
          <span>Shift бег</span>
          <span aria-hidden="true">·</span>
          <span>F удар</span>
          <span aria-hidden="true">·</span>
          <span>C уворот</span>
        </div>
      )}
    </div>
  );
};
