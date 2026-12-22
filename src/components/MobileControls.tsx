import React, { useRef, useState } from 'react';
import { ArrowUp, FastForward, Feather, Heart, Shield, Sparkles, Swords, Zap } from 'lucide-react';
import type { MobileInputState } from '../game/engine';

interface MobileControlsProps {
  inputRef: MobileInputState;
}

export const MobileControls: React.FC<MobileControlsProps> = ({ inputRef }) => {
  const [knobPos, setKnobPos] = useState({ x: 0, y: 0 });
  const joyOrigin = useRef<{ x: number; y: number; id: number } | null>(null);
  const camTouch = useRef<{ x: number; y: number; id: number } | null>(null);
  const MAX_RADIUS = 42;

  const handleJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    joyOrigin.current = { x: cx, y: cy, id: e.pointerId };
    updateJoystick(e.clientX, e.clientY);
  };

  const updateJoystick = (clientX: number, clientY: number) => {
    if (!joyOrigin.current) return;
    const dx = clientX - joyOrigin.current.x;
    const dy = clientY - joyOrigin.current.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, MAX_RADIUS);
    const angle = Math.atan2(dy, dx);
    const nx = dist > 0 ? Math.cos(angle) * clamped : 0;
    const ny = dist > 0 ? Math.sin(angle) * clamped : 0;
    setKnobPos({ x: nx, y: ny });
    inputRef.moveX = nx / MAX_RADIUS;
    inputRef.moveY = -ny / MAX_RADIUS;
  };

  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!joyOrigin.current || joyOrigin.current.id !== e.pointerId) return;
    e.stopPropagation();
    updateJoystick(e.clientX, e.clientY);
  };

  const handleJoyUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!joyOrigin.current || joyOrigin.current.id !== e.pointerId) return;
    joyOrigin.current = null;
    setKnobPos({ x: 0, y: 0 });
    inputRef.moveX = 0;
    inputRef.moveY = 0;
  };

  const handleCamDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (camTouch.current) return;
    camTouch.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
  };
  const handleCamMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!camTouch.current || camTouch.current.id !== e.pointerId) return;
    inputRef.lookDeltaX += e.clientX - camTouch.current.x;
    inputRef.lookDeltaY += e.clientY - camTouch.current.y;
    camTouch.current.x = e.clientX;
    camTouch.current.y = e.clientY;
  };
  const handleCamUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!camTouch.current || camTouch.current.id !== e.pointerId) return;
    camTouch.current = null;
  };

  const holdBind = (key: 'jumpHeld' | 'sprintHeld' | 'webHeld') => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      e.currentTarget.setPointerCapture(e.pointerId);
      inputRef[key] = true;
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      inputRef[key] = false;
    },
    onPointerCancel: () => {
      inputRef[key] = false;
    },
  });

  const tapBind = (key: 'webZipPressed' | 'attackPressed' | 'dodgePressed' | 'glideTogglePressed' | 'specialPressed' | 'healPressed') => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      inputRef[key] = true;
    },
  });

  return (
    <div className="fixed inset-0 z-25 pointer-events-none">
      {/* Transparent touch-look drag pad on right half */}
      <div
        className="absolute right-0 top-16 bottom-0 w-1/2 pointer-events-auto"
        onPointerDown={handleCamDown}
        onPointerMove={handleCamMove}
        onPointerUp={handleCamUp}
        onPointerCancel={handleCamUp}
      />

      {/* Left Virtual Joystick */}
      <div
        className="absolute bottom-6 left-5 w-26 h-26 rounded-full border-2 border-white/25 flex items-center justify-center pointer-events-auto touch-none"
        style={{ backgroundColor: 'rgba(15, 23, 42, 0.56)' }}
        onPointerDown={handleJoyDown}
        onPointerMove={handleJoyMove}
        onPointerUp={handleJoyUp}
        onPointerCancel={handleJoyUp}
      >
        <div
          className="w-11 h-11 rounded-full border-2 border-red-400 shadow-md"
          style={{
            backgroundColor: 'rgba(220, 38, 38, 0.78)',
            transform: `translate(${knobPos.x}px, ${knobPos.y}px)`,
          }}
        />
      </div>

      {/* Right Action Cluster (Spider-Man 2 actions: Wings, Special, Heal, Dodge, Attack, Zip, Sprint, Jump, Web) */}
      <div className="absolute bottom-5 right-4 grid grid-cols-3 gap-2 pointer-events-auto">
        <button
          type="button"
          aria-label="Лечение"
          {...tapBind('healPressed')}
          className="w-12 h-12 rounded-full border border-emerald-400/50 flex flex-col items-center justify-center text-emerald-200 active:scale-95"
          style={{ backgroundColor: 'rgba(6, 78, 59, 0.8)' }}
        >
          <Heart className="w-3.5 h-3.5" />
          <span className="text-[8px] font-semibold mt-0.5">Леч.</span>
        </button>

        <button
          type="button"
          aria-label="Суперспособность"
          {...tapBind('specialPressed')}
          className="w-12 h-12 rounded-full border border-purple-400/60 flex flex-col items-center justify-center text-purple-200 active:scale-95"
          style={{ backgroundColor: 'rgba(88, 28, 135, 0.82)' }}
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span className="text-[8px] font-semibold mt-0.5">Супер</span>
        </button>

        <button
          type="button"
          aria-label="Паутинные крылья"
          {...tapBind('glideTogglePressed')}
          className="w-12 h-12 rounded-full border border-cyan-400/60 flex flex-col items-center justify-center text-cyan-200 active:scale-95"
          style={{ backgroundColor: 'rgba(14, 116, 144, 0.82)' }}
        >
          <Feather className="w-3.5 h-3.5" />
          <span className="text-[8px] font-semibold mt-0.5">Крылья</span>
        </button>

        <button
          type="button"
          aria-label="Уворот"
          {...tapBind('dodgePressed')}
          className="w-12 h-12 rounded-full border border-white/25 flex flex-col items-center justify-center text-white active:scale-95"
          style={{ backgroundColor: 'rgba(30, 41, 59, 0.8)' }}
        >
          <Shield className="w-3.5 h-3.5" />
          <span className="text-[8px] font-semibold mt-0.5">Уворот</span>
        </button>

        <button
          type="button"
          aria-label="Удар"
          {...tapBind('attackPressed')}
          className="w-12 h-12 rounded-full border border-amber-400/50 flex flex-col items-center justify-center text-amber-200 active:scale-95"
          style={{ backgroundColor: 'rgba(146, 64, 14, 0.8)' }}
        >
          <Swords className="w-3.5 h-3.5" />
          <span className="text-[8px] font-semibold mt-0.5">Удар</span>
        </button>

        <button
          type="button"
          aria-label="Рывок на паутине"
          {...tapBind('webZipPressed')}
          className="w-12 h-12 rounded-full border border-sky-400/50 flex flex-col items-center justify-center text-sky-200 active:scale-95"
          style={{ backgroundColor: 'rgba(12, 74, 110, 0.82)' }}
        >
          <Zap className="w-3.5 h-3.5" />
          <span className="text-[8px] font-semibold mt-0.5">Рывок</span>
        </button>

        <button
          type="button"
          aria-label="Ускорение"
          {...holdBind('sprintHeld')}
          className="w-12 h-12 rounded-full border border-white/25 flex flex-col items-center justify-center text-white active:scale-95"
          style={{ backgroundColor: 'rgba(30, 41, 59, 0.8)' }}
        >
          <FastForward className="w-3.5 h-3.5" />
          <span className="text-[8px] font-semibold mt-0.5">Бег</span>
        </button>

        <button
          type="button"
          aria-label="Прыжок"
          {...holdBind('jumpHeld')}
          className="w-13 h-13 rounded-full border-2 border-white/35 flex flex-col items-center justify-center text-white active:scale-95"
          style={{ backgroundColor: 'rgba(30, 58, 138, 0.85)' }}
        >
          <ArrowUp className="w-4 h-4" />
          <span className="text-[8px] font-bold">Прыжок</span>
        </button>

        <button
          type="button"
          aria-label="Паутина"
          {...holdBind('webHeld')}
          className="w-14 h-14 -mt-1 rounded-full border-2 border-red-300 flex flex-col items-center justify-center text-white shadow-lg active:scale-95"
          style={{ backgroundColor: 'rgba(220, 38, 38, 0.9)' }}
        >
          <span className="text-[11px] font-bold">Паутина</span>
        </button>
      </div>
    </div>
  );
};
