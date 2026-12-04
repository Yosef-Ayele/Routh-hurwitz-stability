import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { GripVertical, AlertCircle } from 'lucide-react';
import { Header } from './components/Header';
import { TransferFunctionPanel } from './components/TransferFunctionPanel';
import { RouthTableWorkspace } from './components/RouthTableWorkspace';
import { VerdictAndSPlane } from './components/VerdictAndSPlane';
import { SYSTEM_PRESETS, SystemPreset } from './math/presets';
import { parsePolynomialInput } from './math/parser';
import { evaluateRouthHurwitz, SystemMode } from './math/routh';

const DEFAULT_PRESET = SYSTEM_PRESETS[0];

export function App() {
  // Theme state (default Dark Mode)
  const [isDark, setIsDark] = useState(true);

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [isDark]);

  // Transfer function input state
  const [mode, setMode] = useState<SystemMode>(DEFAULT_PRESET.mode);
  const [numInput, setNumInput] = useState<string>(DEFAULT_PRESET.numerator);
  const [denInput, setDenInput] = useState<string>(DEFAULT_PRESET.denominator);
  const [activePresetId, setActivePresetId] = useState<string | null>(DEFAULT_PRESET.id);

  // Routh display mode & cross-panel root hover sync
  const [displayMode, setDisplayMode] = useState<'exact' | 'decimal'>('exact');
  const [hoveredRootKey, setHoveredRootKey] = useState<string | null>(null);

  // Resizable split-pane width (in pixels on desktop lg+)
  const [leftWidth, setLeftWidth] = useState<number>(400);
  const [isResizing, setIsResizing] = useState<boolean>(false);
  const splitContainerRef = useRef<HTMLDivElement | null>(null);

  const handleSelectPreset = useCallback((preset: SystemPreset) => {
    setMode(preset.mode);
    setNumInput(preset.numerator);
    setDenInput(preset.denominator);
    setActivePresetId(preset.id);
    setHoveredRootKey(null);
  }, []);

  const handleReset = useCallback(() => {
    handleSelectPreset(DEFAULT_PRESET);
    setDisplayMode('exact');
    setLeftWidth(400);
  }, [handleSelectPreset]);

  const handleNumChange = useCallback((val: string) => {
    setNumInput(val);
    setActivePresetId(null);
  }, []);

  const handleDenChange = useCallback((val: string) => {
    setDenInput(val);
    setActivePresetId(null);
  }, []);

  const handleModeChange = useCallback((nextMode: SystemMode) => {
    setMode(nextMode);
    setActivePresetId(null);
  }, []);

  // Parse N(s) and D(s)
  const numParse = useMemo(() => parsePolynomialInput(numInput, true), [numInput]);
  const denParse = useMemo(() => parsePolynomialInput(denInput, false), [denInput]);

  // Run exact Routh-Hurwitz & numerical pole-zero engine
  const analysisResult = useMemo(() => {
    if (!numParse.ok || !denParse.ok) {
      return { ok: false as const, error: 'Fix input syntax errors to compute the Routh array.' };
    }
    try {
      const analysis = evaluateRouthHurwitz(numParse.coeffs, denParse.coeffs, mode);
      if (analysis.order > 10) {
        return {
          ok: false as const,
          error: `Characteristic polynomial degree (${analysis.order}) exceeds maximum supported order (10).`,
        };
      }
      return { ok: true as const, analysis };
    } catch (err) {
      return {
        ok: false as const,
        error: err instanceof Error ? err.message : 'Unable to evaluate transfer function.',
      };
    }
  }, [numParse, denParse, mode]);

  // Pointer-based draggable splitter handlers
  const handleSplitterPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsResizing(true);
  };

  const handleSplitterPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isResizing || !splitContainerRef.current) return;
    const rect = splitContainerRef.current.getBoundingClientRect();
    const rawWidth = e.clientX - rect.left;
    const minW = 300;
    const maxW = Math.min(680, rect.width - 420);
    setLeftWidth(Math.max(minW, Math.min(maxW, rawWidth)));
  };

  const handleSplitterPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isResizing) {
      e.currentTarget.releasePointerCapture(e.pointerId);
      setIsResizing(false);
    }
  };

  const handleSplitterKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setLeftWidth((w) => Math.max(300, w - 24));
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      setLeftWidth((w) => Math.min(680, w + 24));
    }
  };

  return (
    <div className="min-h-screen lg:h-screen flex flex-col bg-[#F8FAFC] dark:bg-[#0B0F19] text-slate-900 dark:text-slate-100">
      <Header
        isDark={isDark}
        onToggleTheme={() => setIsDark((d) => !d)}
        activePresetId={activePresetId}
        onSelectPreset={handleSelectPreset}
        onReset={handleReset}
      />

      {/* Flexible Split Workspace */}
      <div
        ref={splitContainerRef}
        className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden"
      >
        {/* Left Panel: Transfer Function Input & Pre-Check */}
        <div
          className="w-full lg:w-[var(--panel-width)] lg:shrink-0 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800/90 lg:h-full overflow-hidden"
          style={{
            ['--panel-width' as string]: `${leftWidth}px`,
          }}
        >
          <TransferFunctionPanel
            mode={mode}
            onModeChange={handleModeChange}
            numInput={numInput}
            denInput={denInput}
            onNumChange={handleNumChange}
            onDenChange={handleDenChange}
            numParse={numParse}
            denParse={denParse}
            analysis={analysisResult.ok ? analysisResult.analysis : null}
            hoveredRootKey={hoveredRootKey}
            onHoverRoot={setHoveredRootKey}
          />
        </div>

        {/* Draggable Splitter Bar (desktop lg+) */}
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize Transfer Function Input Panel and Analysis Workspace"
          aria-valuenow={leftWidth}
          aria-valuemin={300}
          aria-valuemax={680}
          tabIndex={0}
          onPointerDown={handleSplitterPointerDown}
          onPointerMove={handleSplitterPointerMove}
          onPointerUp={handleSplitterPointerUp}
          onKeyDown={handleSplitterKeyDown}
          className={`hidden lg:flex items-center justify-center w-2 shrink-0 cursor-col-resize select-none transition-colors focus:outline-none focus-visible:bg-sky-500/30 ${
            isResizing
              ? 'bg-sky-500/30 dark:bg-[#38BDF8]/30'
              : 'bg-slate-100 dark:bg-[#0D1321] hover:bg-sky-500/20 dark:hover:bg-[#38BDF8]/20'
          }`}
          title="Drag to resize panels"
        >
          <GripVertical className="w-3.5 h-3.5 text-slate-400 dark:text-slate-600" />
        </div>

        {/* Right Panel: Stability Verdict, Routh Array & Complex s-Plane */}
        <main className="flex-1 min-w-0 lg:h-full overflow-y-auto p-5 lg:p-6">
          {analysisResult.ok ? (
            <div className="max-w-5xl mx-auto flex flex-col gap-5 pb-8">
              <VerdictAndSPlane
                analysis={analysisResult.analysis}
                hoveredRootKey={hoveredRootKey}
                onHoverRoot={setHoveredRootKey}
                section="verdict"
              />

              <RouthTableWorkspace
                analysis={analysisResult.analysis}
                displayMode={displayMode}
                onDisplayModeChange={setDisplayMode}
              />

              <VerdictAndSPlane
                analysis={analysisResult.analysis}
                hoveredRootKey={hoveredRootKey}
                onHoverRoot={setHoveredRootKey}
                section="splane"
              />
            </div>
          ) : (
            <div className="max-w-xl mx-auto mt-16 rounded-xl border border-rose-500/30 bg-white dark:bg-[#111827] p-6 flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-rose-600 dark:text-[#F43F5E] shrink-0 mt-0.5" />
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Invalid Transfer Function Input
                </h2>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {analysisResult.error}
                </p>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

export default App;
