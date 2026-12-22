import React from 'react';

interface LoadingScreenProps {
  progress: number;
  label: string;
}

export const LoadingScreen: React.FC<LoadingScreenProps> = ({ progress, label }) => {
  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#080d18] text-slate-100"
      aria-live="polite"
    >
      {/* Subtle radial web motif */}
      <svg
        className="w-24 h-24 mb-6 text-red-600"
        viewBox="0 0 100 100"
        fill="none"
        aria-hidden="true"
      >
        <circle cx="50" cy="50" r="46" stroke="currentColor" strokeWidth="1.5" strokeOpacity="0.25" />
        <circle cx="50" cy="50" r="32" stroke="currentColor" strokeWidth="1.5" strokeOpacity="0.35" />
        <path
          d="M50 18 L55 34 L68 25 L62 42 L78 40 L63 51 L78 65 L61 60 L66 78 L53 64 L50 84 L47 64 L34 78 L39 60 L22 65 L37 51 L22 40 L38 42 L32 25 L45 34 Z"
          fill="#dc2626"
        />
        <ellipse cx="50" cy="52" rx="7" ry="12" fill="#080d18" />
      </svg>

      <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-wider uppercase text-white mb-2">
        Паук: Нью-Йорк
      </h1>
      <p className="text-sm text-slate-400 mb-6">{label}</p>

      <div className="w-64 sm:w-80 h-2 bg-slate-800 rounded-full overflow-hidden">
        <div
          className="h-full bg-red-600 transition-transform duration-200 origin-left"
          style={{ transform: `scaleX(${Math.max(0.05, Math.min(1, progress / 100))})` }}
        />
      </div>
      <div className="font-mono-num text-xs text-slate-400 mt-3">{Math.round(progress)}%</div>
    </div>
  );
};
