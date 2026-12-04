import React from 'react';
import { Sun, Moon, RotateCcw } from 'lucide-react';
import { SYSTEM_PRESETS, SystemPreset } from '../math/presets';

interface HeaderProps {
  isDark: boolean;
  onToggleTheme: () => void;
  activePresetId: string | null;
  onSelectPreset: (preset: SystemPreset) => void;
  onReset: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  isDark,
  onToggleTheme,
  activePresetId,
  onSelectPreset,
  onReset,
}) => {
  return (
    <div className="shrink-0 border-b border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0B0F19]">
      {/* Primary Top Bar */}
      <header className="flex items-center justify-between gap-6 px-5 h-14">
        <div className="flex items-center gap-3 min-w-0">
          <span className="text-base font-semibold tracking-tight text-slate-900 dark:text-slate-50 whitespace-nowrap shrink-0">
            Routh-Hurwitz Stability Evaluator
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="Reset to default 4th-order stable system"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#111827] text-slate-700 dark:text-slate-200 hover:border-sky-500/50 hover:text-sky-600 dark:hover:text-[#38BDF8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          >
            {isDark ? (
              <>
                <Sun className="w-3.5 h-3.5 text-amber-400" />
                <span>Light Mode</span>
              </>
            ) : (
              <>
                <Moon className="w-3.5 h-3.5 text-sky-600" />
                <span>Dark Mode</span>
              </>
            )}
          </button>
        </div>
      </header>

      {/* Textbook & Edge-Case Preset Bar */}
      <div className="border-t border-slate-100 dark:border-slate-800/70 bg-slate-50/70 dark:bg-[#0E1422] px-5 py-2">
        <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0 mr-1">
            Presets
          </span>
          {SYSTEM_PRESETS.map((preset) => {
            const isActive = activePresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onSelectPreset(preset)}
                title={preset.description}
                className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-sky-500/12 dark:bg-[#38BDF8]/15 border-sky-500/60 dark:border-[#38BDF8]/60 text-sky-700 dark:text-[#38BDF8]'
                    : 'bg-white dark:bg-[#111827] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
