import React, { useState } from 'react';
import { X } from 'lucide-react';
import type { ColorGradeMode, GameSettings, GraphicsQuality, TimeOfDayMode, TouchControlsMode, WeatherMode } from '../game/types';

interface SettingsModalProps {
  initialTab: 'graphics' | 'controls';
  settings: GameSettings;
  onChange: (next: GameSettings) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  initialTab,
  settings,
  onChange,
  onClose,
}) => {
  const [tab, setTab] = useState<'graphics' | 'controls'>(initialTab);

  const setGraphics = <K extends keyof GameSettings['graphics']>(
    key: K,
    val: GameSettings['graphics'][K]
  ) => {
    onChange({
      ...settings,
      graphics: { ...settings.graphics, [key]: val },
    });
  };

  const setControls = <K extends keyof GameSettings['controls']>(
    key: K,
    val: GameSettings['controls'][K]
  ) => {
    onChange({
      ...settings,
      controls: { ...settings.controls, [key]: val },
    });
  };

  const segBtn = (active: boolean) =>
    `px-3 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
      active ? 'bg-red-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
    }`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(8, 13, 24, 0.78)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Настройки игры"
    >
      <div className="w-full max-w-lg rounded-xl border border-white/15 bg-[#0f172a] text-slate-100 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTab('graphics')}
              className={`px-3.5 py-1.5 text-sm font-semibold rounded-lg cursor-pointer ${
                tab === 'graphics' ? 'bg-red-600 text-white' : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              Графика
            </button>
            <button
              type="button"
              onClick={() => setTab('controls')}
              className={`px-3.5 py-1.5 text-sm font-semibold rounded-lg cursor-pointer ${
                tab === 'controls' ? 'bg-red-600 text-white' : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              Управление
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть настройки"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-300 hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-5 max-h-[70vh] overflow-y-auto settings-scroll">
          {tab === 'graphics' ? (
            <>
              <div>
                <div className="text-xs font-semibold text-slate-300 mb-2">Качество графики</div>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      ['low', 'Низкое'],
                      ['medium', 'Среднее'],
                      ['high', 'Высокое'],
                    ] as Array<[GraphicsQuality, string]>
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setGraphics('quality', val)}
                      className={segBtn(settings.graphics.quality === val)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-xs font-semibold text-slate-300 mb-2">Время суток</div>
                <div className="grid grid-cols-4 gap-2">
                  {(
                    [
                      ['day', 'День'],
                      ['sunset', 'Закат'],
                      ['night', 'Ночь'],
                      ['auto', 'Авто'],
                    ] as Array<[TimeOfDayMode, string]>
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setGraphics('timeOfDay', val)}
                      className={segBtn(settings.graphics.timeOfDay === val)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-xs font-semibold text-slate-300 mb-2">Погода</div>
                <div className="grid grid-cols-4 gap-2">
                  {(
                    [
                      ['clear', 'Ясно'],
                      ['rain', 'Дождь'],
                      ['fog', 'Туман'],
                      ['storm', 'Гроза'],
                    ] as Array<[WeatherMode, string]>
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setGraphics('weather', val)}
                      className={segBtn(settings.graphics.weather === val)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-xs font-semibold text-slate-300 mb-2">Цветокоррекция (фильтр камеры)</div>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      ['cinema', 'Кино'],
                      ['neon', 'Неон'],
                      ['natural', 'Натуральный'],
                    ] as Array<[ColorGradeMode, string]>
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setGraphics('colorGrade', val)}
                      className={segBtn((settings.graphics.colorGrade || 'cinema') === val)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-white/10">
                <label htmlFor="opt-shadows" className="text-sm text-slate-200">
                  Реалистичные тени
                </label>
                <input
                  id="opt-shadows"
                  type="checkbox"
                  checked={settings.graphics.shadows}
                  onChange={(e) => setGraphics('shadows', e.target.checked)}
                  className="w-5 h-5 accent-red-600 cursor-pointer"
                />
              </div>

              <div className="flex items-center justify-between">
                <label htmlFor="opt-refl" className="text-sm text-slate-200">
                  Отражения стекла и металла
                </label>
                <input
                  id="opt-refl"
                  type="checkbox"
                  checked={settings.graphics.reflections}
                  onChange={(e) => setGraphics('reflections', e.target.checked)}
                  className="w-5 h-5 accent-red-600 cursor-pointer"
                />
              </div>
            </>
          ) : (
            <>
              <div>
                <div className="flex justify-between text-xs font-semibold text-slate-300 mb-2">
                  <label htmlFor="opt-sens">Чувствительность камеры</label>
                  <span className="font-mono-num text-white">{settings.controls.sensitivity.toFixed(1)}×</span>
                </div>
                <input
                  id="opt-sens"
                  type="range"
                  min="0.4"
                  max="2.2"
                  step="0.1"
                  value={settings.controls.sensitivity}
                  onChange={(e) => setControls('sensitivity', parseFloat(e.target.value))}
                  className="w-full accent-red-600 cursor-pointer"
                />
              </div>

              <div>
                <div className="text-xs font-semibold text-slate-300 mb-2">Сенсорное управление (телефон / планшет)</div>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      ['auto', 'Авто'],
                      ['on', 'Всегда вкл.'],
                      ['off', 'Выкл.'],
                    ] as Array<[TouchControlsMode, string]>
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setControls('touchControls', val)}
                      className={segBtn(settings.controls.touchControls === val)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-white/10">
                <label htmlFor="opt-invy" className="text-sm text-slate-200">
                  Инвертировать вертикальную ось камеры
                </label>
                <input
                  id="opt-invy"
                  type="checkbox"
                  checked={settings.controls.invertY}
                  onChange={(e) => setControls('invertY', e.target.checked)}
                  className="w-5 h-5 accent-red-600 cursor-pointer"
                />
              </div>

              <div className="flex items-center justify-between">
                <label htmlFor="opt-anchor" className="text-sm text-slate-200">
                  Подсказка точки захвата паутины
                </label>
                <input
                  id="opt-anchor"
                  type="checkbox"
                  checked={settings.controls.autoWebAnchor}
                  onChange={(e) => setControls('autoWebAnchor', e.target.checked)}
                  className="w-5 h-5 accent-red-600 cursor-pointer"
                />
              </div>

              <div className="pt-3 border-t border-white/10 text-xs text-slate-300 space-y-1.5">
                <div className="font-semibold text-white mb-2">Клавиши управления (ПК)</div>
                <div className="flex justify-between">
                  <span>Движение / Бег по стенам</span>
                  <span className="font-mono-num text-slate-100">WASD / Стрелки</span>
                </div>
                <div className="flex justify-between">
                  <span>Паутина (удерживать)</span>
                  <span className="font-mono-num text-slate-100">E или ЛКМ</span>
                </div>
                <div className="flex justify-between">
                  <span>Паутинные крылья (планирование)</span>
                  <span className="font-mono-num text-slate-100">V или удерж. Space</span>
                </div>
                <div className="flex justify-between">
                  <span>Рывок на паутине</span>
                  <span className="font-mono-num text-slate-100">Q или ПКМ</span>
                </div>
                <div className="flex justify-between">
                  <span>Суперспособность костюма</span>
                  <span className="font-mono-num text-slate-100">G</span>
                </div>
                <div className="flex justify-between">
                  <span>Лечение за Фокус</span>
                  <span className="font-mono-num text-slate-100">H</span>
                </div>
                <div className="flex justify-between">
                  <span>Комбо (4 удара) / Уворот</span>
                  <span className="font-mono-num text-slate-100">F / C</span>
                </div>
                <div className="flex justify-between">
                  <span>Смена костюма</span>
                  <span className="font-mono-num text-slate-100">1 / 2 / 3</span>
                </div>
                <div className="flex justify-between">
                  <span>Время суток / Погода / Фильтр</span>
                  <span className="font-mono-num text-slate-100">T / Y / J</span>
                </div>
                <div className="flex justify-between">
                  <span>Пауза / Звук</span>
                  <span className="font-mono-num text-slate-100">Esc, P / M</span>
                </div>
              </div>
            </>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-white/10 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-sm font-semibold cursor-pointer"
          >
            Готово
          </button>
        </div>
      </div>
    </div>
  );
};
