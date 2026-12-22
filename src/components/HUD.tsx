import React, { useEffect, useRef } from 'react';
import { CloudRain, Feather, Film, Heart, Pause, Sun, Volume2, VolumeX, Wind, Zap } from 'lucide-react';
import { getColorGradeLabel } from '../game/rules';
import { SUIT_META } from '../game/types';
import type { HudSnapshot, SuitId } from '../game/types';

interface HUDProps {
  hud: HudSnapshot;
  muted: boolean;
  onMinimapCanvasReady: (canvas: HTMLCanvasElement | null) => void;
  onToggleMute: () => void;
  onTogglePause: () => void;
  onCycleTime: () => void;
  onCycleWeather: () => void;
  onCycleColorGrade: () => void;
  onSelectSuit: (suit: SuitId) => void;
  onTriggerHeal: () => void;
  onTriggerSpecial: () => void;
  onToggleGlide: () => void;
  showDesktopHint: boolean;
}

const WEATHER_LABELS = {
  clear: 'Ясно',
  rain: 'Дождь',
  fog: 'Туман',
  storm: 'Гроза',
};

const SUIT_LIST: SuitId[] = ['advanced', 'symbiote', 'miles'];

export const HUD: React.FC<HUDProps> = ({
  hud,
  muted,
  onMinimapCanvasReady,
  onToggleMute,
  onTogglePause,
  onCycleTime,
  onCycleWeather,
  onCycleColorGrade,
  onSelectSuit,
  onTriggerHeal,
  onTriggerSpecial,
  onToggleGlide,
  showDesktopHint,
}) => {
  const minimapRef = useRef<HTMLCanvasElement | null>(null);
  const ghostHpRef = useRef<number>(hud.hp);

  useEffect(() => {
    onMinimapCanvasReady(minimapRef.current);
    return () => onMinimapCanvasReady(null);
  }, [onMinimapCanvasReady]);

  if (hud.hp >= ghostHpRef.current) {
    ghostHpRef.current = hud.hp;
  } else {
    ghostHpRef.current = Math.max(hud.hp, ghostHpRef.current - 2.2);
  }

  const hpPct = Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100));
  const ghostPct = Math.max(hpPct, Math.min(100, (ghostHpRef.current / hud.maxHp) * 100));
  const stamPct = Math.max(0, Math.min(100, (hud.stamina / hud.maxStamina) * 100));
  const focusPct = Math.max(0, Math.min(100, (hud.focus / hud.maxFocus) * 100));
  const suitMeta = SUIT_META[hud.suit];
  const specialReady = hud.specialCooldown <= 0.05;
  const specialCdPct = Math.min(100, Math.max(0, (hud.specialCooldown / Math.max(1, hud.specialMaxCooldown)) * 100));

  return (
    <div className="fixed inset-0 z-20 pointer-events-none overflow-hidden">
      {/* Low-HP danger vignette */}
      {hud.hp <= 30 && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            boxShadow: `inset 0 0 120px rgba(220, 38, 38, ${0.44 - (hud.hp / 30) * 0.2})`,
          }}
        />
      )}

      {/* Wind Tunnel high-speed rim aura */}
      {hud.inWindTunnel && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            boxShadow: 'inset 0 0 90px rgba(56, 189, 248, 0.32)',
          }}
        />
      )}

      {/* Spider-Sense Alert Flash (sharp static warning banner) */}
      {hud.spiderSenseActive && (
        <div className="fixed left-1/2 top-[38%] -translate-x-1/2 -translate-y-1/2 pointer-events-none">
          <div
            className="px-3 py-1 rounded-md border-2 border-yellow-300 text-[11px] font-bold uppercase tracking-widest text-yellow-200 shadow-lg"
            style={{ backgroundColor: 'rgba(127, 29, 29, 0.86)' }}
          >
            Чутьё · C уворот
          </div>
        </div>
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
          <div
            className="w-7 h-7 border-2 rotate-45 flex items-center justify-center"
            style={{ borderColor: suitMeta.accentHex }}
          >
            <div className="w-2 h-2 bg-white" />
          </div>
          <div className="text-[10px] font-mono-num text-white text-center mt-1 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
            {hud.anchorDistance}м
          </div>
        </div>
      )}

      {/* Top-Left: Health, Focus, Stamina, Speed & District */}
      <div className="absolute top-3 left-3 sm:top-4 sm:left-4 flex flex-col gap-1.5 sm:gap-2 max-w-[162px] sm:max-w-[238px]">
        <div
          className="px-2.5 py-2 sm:px-3.5 sm:py-2.5 rounded-lg border border-white/15"
          style={{ backgroundColor: 'rgba(8, 12, 24, 0.84)' }}
        >
          <div className="flex items-baseline justify-between mb-1">
            <span className="text-[10px] sm:text-[11px] font-semibold tracking-wider text-slate-300 uppercase">Здоровье</span>
            <span className="font-mono-num text-xs sm:text-sm font-bold text-white">{hud.hp}</span>
          </div>
          <div className="relative h-2 sm:h-2.5 w-32 sm:w-48 bg-slate-800 rounded-sm overflow-hidden">
            <div
              className="absolute inset-y-0 left-0 bg-amber-400/75 transition-transform duration-300 origin-left"
              style={{ transform: `scaleX(${ghostPct / 100})`, width: '100%' }}
            />
            <div
              className="absolute inset-y-0 left-0 transition-transform duration-100 origin-left"
              style={{
                backgroundColor: hud.hp <= 30 ? '#ef4444' : suitMeta.accentHex,
                transform: `scaleX(${hpPct / 100})`,
                width: '100%',
              }}
            />
          </div>

          {/* Focus Meter (Gold/White bar for H Heal) */}
          <div className="flex items-center justify-between mt-1.5 text-[9px] sm:text-[10px] text-amber-200 font-semibold uppercase tracking-wide">
            <span>Фокус</span>
            <span className="font-mono-num">{hud.focus}%</span>
          </div>
          <div className="relative h-1.5 w-32 sm:w-48 bg-slate-800 rounded-sm overflow-hidden mt-0.5">
            <div
              className="absolute inset-y-0 left-0 transition-transform duration-100 origin-left"
              style={{
                backgroundColor: hud.focus >= 40 ? '#facc15' : '#ca8a04',
                transform: `scaleX(${focusPct / 100})`,
                width: '100%',
              }}
            />
          </div>

          {/* Stamina Bar */}
          <div className="relative h-1 w-32 sm:w-48 bg-slate-800 rounded-sm overflow-hidden mt-1.5">
            <div
              className="absolute inset-y-0 left-0 bg-sky-400 transition-transform duration-75 origin-left"
              style={{ transform: `scaleX(${stamPct / 100})`, width: '100%' }}
            />
          </div>

          <div className="flex items-center justify-between mt-1.5 text-[10px] sm:text-xs text-slate-300 font-mono-num">
            <span>{hud.speedKmh} км/ч</span>
            <span>{hud.altitudeM} м</span>
            {hud.combo > 1 && <span className="text-amber-400 font-bold">x{hud.combo}</span>}
          </div>
        </div>

        <div className="text-[11px] text-slate-200/95 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] px-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
          <span>{hud.districtName}</span>
          {hud.inWindTunnel && (
            <span className="text-sky-300 font-bold flex items-center gap-0.5">
              · <Wind className="w-3 h-3 inline" /> Поток
            </span>
          )}
          {hud.isGliding && !hud.inWindTunnel && (
            <span className="text-cyan-300 font-bold">· Крылья</span>
          )}
          {hud.isSwinging && <span className="text-red-400 font-semibold">· Паутина</span>}
          {hud.isWallRunning && <span className="text-sky-300 font-semibold">· Стена</span>}
          {hud.isCeilingHanging && <span className="text-sky-300 font-semibold">· Потолок</span>}
        </div>

        {hud.activeMission && (
          <div
            className="sm:hidden px-2.5 py-1 rounded-lg border border-white/10 text-[10px] text-white"
            style={{ backgroundColor: 'rgba(8, 12, 24, 0.82)' }}
          >
            <span className="font-bold">{hud.activeMission.title}</span>{' '}
            <span className="font-mono-num text-red-400">
              {hud.activeMission.progress}/{hud.activeMission.target}
            </span>
          </div>
        )}
      </div>

      {/* Top-Center: Active Mission & Toast Strip */}
      <div className="absolute top-4 left-1/2 -translate-x-1/2 hidden sm:flex flex-col items-center gap-1.5 max-w-md">
        {hud.activeMission && (
          <div
            className="px-4 py-2 rounded-lg border border-white/15 text-center"
            style={{ backgroundColor: 'rgba(8, 12, 24, 0.82)' }}
          >
            <div className="flex items-center justify-center gap-2.5 text-sm font-bold text-white">
              <span>{hud.activeMission.title}</span>
              <span className="font-mono-num" style={{ color: suitMeta.accentHex }}>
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
                    : 'rgba(15, 23, 42, 0.9)',
              borderColor:
                hud.toastKind === 'success'
                  ? 'rgba(74, 222, 128, 0.45)'
                  : hud.toastKind === 'danger'
                    ? 'rgba(248, 113, 113, 0.45)'
                    : 'rgba(255, 255, 255, 0.18)',
            }}
          >
            {hud.toastText}
          </div>
        )}
      </div>

      {/* Top-Right: Utility Controls + City Minimap + Score */}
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
            style={{ backgroundColor: 'rgba(8, 12, 24, 0.84)' }}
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
            style={{ backgroundColor: 'rgba(8, 12, 24, 0.84)' }}
          >
            <CloudRain className="w-3.5 h-3.5 text-sky-400" />
            <span className="hidden md:inline">{WEATHER_LABELS[hud.weather]}</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            title="Цветокоррекция (J)"
            aria-label="Сменить цветокоррекцию"
            onClick={(e) => {
              e.currentTarget.blur();
              onCycleColorGrade();
            }}
            className="h-8 sm:h-9 px-2 sm:px-2.5 rounded-lg border border-white/15 hidden sm:flex items-center gap-1 text-xs text-slate-100 cursor-pointer hover:bg-slate-800"
            style={{ backgroundColor: 'rgba(8, 12, 24, 0.84)' }}
          >
            <Film className="w-3.5 h-3.5 text-rose-400" />
            <span className="hidden md:inline">{getColorGradeLabel(hud.colorGrade)}</span>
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
            style={{ backgroundColor: 'rgba(8, 12, 24, 0.84)' }}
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
            style={{ backgroundColor: 'rgba(8, 12, 24, 0.84)' }}
          >
            <Pause className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>
        </div>

        {/* Live circular city minimap */}
        <div
          className="relative w-24 h-24 sm:w-[126px] sm:h-[126px] rounded-full border-2 overflow-hidden shadow-lg"
          style={{ backgroundColor: '#0c1626', borderColor: suitMeta.accentHex }}
        >
          <canvas ref={minimapRef} width={126} height={126} className="block w-full h-full" />
        </div>

        {/* Score counters */}
        <div
          className="px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-lg border border-white/10 text-right font-mono-num text-[10px] sm:text-xs text-slate-200"
          style={{ backgroundColor: 'rgba(8, 12, 24, 0.82)' }}
        >
          <div>
            Счёт: <strong className="text-white">{hud.score}</strong>
          </div>
          <div className="text-[10px] sm:text-[11px] text-slate-300 mt-0.5">
            Заданий: {hud.missionsCompleted} · Жетоны: {hud.collectiblesFound}/{hud.collectiblesTotal}
          </div>
        </div>
      </div>

      {/* Bottom-Left Desktop Ability & Suit Dock */}
      {showDesktopHint && (
        <div className="hidden sm:flex fixed bottom-3.5 left-4 flex-col gap-2 pointer-events-auto">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onTriggerSpecial();
              }}
              className="relative overflow-hidden px-3 py-2 rounded-lg border text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              style={{
                backgroundColor: 'rgba(8, 12, 24, 0.86)',
                borderColor: specialReady ? suitMeta.accentHex : 'rgba(255,255,255,0.16)',
                color: specialReady ? '#ffffff' : '#94a3b8',
              }}
            >
              {!specialReady && (
                <div
                  className="absolute inset-0 bg-slate-900/75 origin-bottom"
                  style={{ transform: `scaleY(${specialCdPct / 100})` }}
                />
              )}
              <Zap className="w-3.5 h-3.5 relative z-10" style={{ color: suitMeta.accentHex }} />
              <span className="relative z-10">{suitMeta.abilityName}</span>
              <span className="relative z-10 font-mono-num text-[10px] px-1 rounded bg-white/10">G</span>
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onTriggerHeal();
              }}
              className="px-2.5 py-2 rounded-lg border text-xs font-bold flex items-center gap-1 cursor-pointer"
              style={{
                backgroundColor: 'rgba(8, 12, 24, 0.86)',
                borderColor: hud.focus >= 40 ? '#facc15' : 'rgba(255,255,255,0.16)',
                color: hud.focus >= 40 ? '#fef08a' : '#94a3b8',
              }}
            >
              <Heart className="w-3.5 h-3.5" />
              <span className="font-mono-num text-[10px] px-1 rounded bg-white/10">H</span>
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleGlide();
              }}
              className="px-2.5 py-2 rounded-lg border text-xs font-bold flex items-center gap-1 cursor-pointer"
              style={{
                backgroundColor: hud.isGliding ? 'rgba(14, 116, 144, 0.88)' : 'rgba(8, 12, 24, 0.86)',
                borderColor: hud.isGliding ? '#38bdf8' : 'rgba(255,255,255,0.16)',
                color: '#e0f2fe',
              }}
            >
              <Feather className="w-3.5 h-3.5" />
              <span className="font-mono-num text-[10px] px-1 rounded bg-white/10">V</span>
            </button>
          </div>

          <div className="flex items-center gap-1">
            {SUIT_LIST.map((sId, idx) => {
              const m = SUIT_META[sId];
              const active = hud.suit === sId;
              return (
                <button
                  key={sId}
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onSelectSuit(sId);
                  }}
                  className="px-2 py-1 rounded text-[10px] font-bold border cursor-pointer"
                  style={{
                    backgroundColor: active ? m.accentHex : 'rgba(8, 12, 24, 0.82)',
                    borderColor: active ? '#ffffff' : 'rgba(255,255,255,0.14)',
                    color: active ? '#ffffff' : '#cbd5e1',
                  }}
                >
                  {idx + 1} · {m.name}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Center subtle aim dot */}
      <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-white/55 pointer-events-none" />

      {/* Desktop compact bottom-right control legend */}
      {showDesktopHint && (
        <div
          className="hidden lg:flex fixed bottom-3.5 right-4 items-center gap-2.5 text-[11px] text-slate-200 px-3.5 py-1.5 rounded-md border border-white/10 whitespace-nowrap"
          style={{ backgroundColor: 'rgba(8, 12, 24, 0.78)' }}
        >
          <span>WASD</span>
          <span aria-hidden="true">·</span>
          <span>E/ЛКМ паутина</span>
          <span aria-hidden="true">·</span>
          <span>Q рывок</span>
          <span aria-hidden="true">·</span>
          <span>F комбо</span>
          <span aria-hidden="true">·</span>
          <span>C уворот</span>
          <span aria-hidden="true">·</span>
          <span>Shift буст</span>
        </div>
      )}
    </div>
  );
};
