import React from 'react';
import {
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ArrowRightLeft,
} from 'lucide-react';
import { MathTex } from './MathTex';
import { RouthAnalysis, SystemMode } from '../math/routh';
import { ParseResult } from '../math/parser';
import { formatComplexRoot } from '../math/roots';
import { ratToPlain } from '../math/rational';

interface TransferFunctionPanelProps {
  mode: SystemMode;
  onModeChange: (mode: SystemMode) => void;
  numInput: string;
  denInput: string;
  onNumChange: (value: string) => void;
  onDenChange: (value: string) => void;
  numParse: ParseResult;
  denParse: ParseResult;
  analysis: RouthAnalysis | null;
  hoveredRootKey: string | null;
  onHoverRoot: (key: string | null) => void;
}

export const TransferFunctionPanel: React.FC<TransferFunctionPanelProps> = ({
  mode,
  onModeChange,
  numInput,
  denInput,
  onNumChange,
  onDenChange,
  numParse,
  denParse,
  analysis,
  hoveredRootKey,
  onHoverRoot,
}) => {
  const convertInputToArray = (parsed: ParseResult, setter: (v: string) => void) => {
    if (!parsed.ok) return;
    setter(parsed.coeffs.map(ratToPlain).join(', '));
  };

  return (
    <aside className="h-full overflow-y-auto bg-white dark:bg-[#111827] p-5 flex flex-col gap-6">
      {/* Section 1: System Configuration */}
      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            System Configuration
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Up to 10th order
          </span>
        </div>

        <div
          className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800"
          role="tablist"
          aria-label="System Configuration Mode"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'closed-loop'}
            onClick={() => onModeChange('closed-loop')}
            className={`px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap truncate cursor-pointer ${
              mode === 'closed-loop'
                ? 'bg-white dark:bg-[#1E293B] text-sky-700 dark:text-[#38BDF8] shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Closed-Loop T(s)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'unity-feedback'}
            onClick={() => onModeChange('unity-feedback')}
            className={`px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap truncate cursor-pointer ${
              mode === 'unity-feedback'
                ? 'bg-white dark:bg-[#1E293B] text-sky-700 dark:text-[#38BDF8] shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Unity-Feedback G(s)
          </button>
        </div>

        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
          {mode === 'closed-loop' ? (
            <>
              Extracts characteristic equation directly from denominator{' '}
              <MathTex tex="P(s) = D(s) = 0" />.
            </>
          ) : (
            <>
              Computes closed-loop characteristic equation from{' '}
              <MathTex tex="1 + G(s) = 0 \Rightarrow P(s) = D(s) + N(s) = 0" />.
            </>
          )}
        </p>
      </section>

      {/* Section 2: Transfer Function Polynomial Inputs */}
      <section className="flex flex-col gap-4 border-t border-slate-100 dark:border-slate-800 pt-5">
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="numerator-input"
              className="text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              Numerator <MathTex tex="N(s)" />
            </label>
            <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
              {numParse.ok && (
                <span>
                  {numParse.detectedFormat === 'polynomial' ? 'Polynomial' : 'Coeff Array'} · deg{' '}
                  {numParse.degree}
                </span>
              )}
              {numParse.ok && numParse.detectedFormat === 'polynomial' && (
                <button
                  type="button"
                  onClick={() => convertInputToArray(numParse, onNumChange)}
                  className="text-sky-600 dark:text-[#38BDF8] hover:underline cursor-pointer"
                  title="Convert to descending coefficient array"
                >
                  as array
                </button>
              )}
            </div>
          </div>
          <input
            id="numerator-input"
            type="text"
            value={numInput}
            onChange={(e) => onNumChange(e.target.value)}
            spellCheck={false}
            placeholder="e.g. 50  or  s + 10  or  1, 10"
            className={`w-full px-3 py-2 text-sm font-mono rounded-lg border bg-slate-50 dark:bg-[#0B0F19] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-600 focus:outline-none focus:ring-2 transition-colors ${
              numParse.ok
                ? 'border-slate-200 dark:border-slate-700/80 focus:border-sky-500 dark:focus:border-[#38BDF8] focus:ring-sky-500/20'
                : 'border-rose-500 dark:border-rose-500/80 focus:ring-rose-500/20'
            }`}
          />
          {!numParse.ok && (
            <p className="text-xs text-rose-600 dark:text-rose-400 flex items-start gap-1.5">
              <XCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>{numParse.error}</span>
            </p>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="denominator-input"
              className="text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              Denominator <MathTex tex="D(s)" />
            </label>
            <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
              {denParse.ok && (
                <span>
                  {denParse.detectedFormat === 'polynomial' ? 'Polynomial' : 'Coeff Array'} · deg{' '}
                  {denParse.degree}
                </span>
              )}
              {denParse.ok && denParse.detectedFormat === 'polynomial' && (
                <button
                  type="button"
                  onClick={() => convertInputToArray(denParse, onDenChange)}
                  className="text-sky-600 dark:text-[#38BDF8] hover:underline cursor-pointer"
                  title="Convert to descending coefficient array"
                >
                  as array
                </button>
              )}
            </div>
          </div>
          <textarea
            id="denominator-input"
            rows={2}
            value={denInput}
            onChange={(e) => onDenChange(e.target.value)}
            spellCheck={false}
            placeholder="e.g. s^4 + 5s^3 + 20s^2 + 40s + 50  or  1, 5, 20, 40, 50"
            className={`w-full px-3 py-2 text-sm font-mono rounded-lg border bg-slate-50 dark:bg-[#0B0F19] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-600 focus:outline-none focus:ring-2 resize-y transition-colors ${
              denParse.ok
                ? 'border-slate-200 dark:border-slate-700/80 focus:border-sky-500 dark:focus:border-[#38BDF8] focus:ring-sky-500/20'
                : 'border-rose-500 dark:border-rose-500/80 focus:ring-rose-500/20'
            }`}
          />
          {!denParse.ok && (
            <p className="text-xs text-rose-600 dark:text-rose-400 flex items-start gap-1.5">
              <XCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>{denParse.error}</span>
            </p>
          )}
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Accepts descending coefficients (<code className="font-mono">1, 5, 20, 40, 50</code>) or
            polynomial strings (<code className="font-mono">s^4 + 5s^3 + 20s^2 + 40s + 50</code>),
            including negatives, decimals, and fractions.
          </p>
        </div>
      </section>

      {/* Section 3: Rendered Transfer Function & Characteristic Normalization */}
      {analysis && (
        <>
          <section className="flex flex-col gap-3 border-t border-slate-100 dark:border-slate-800 pt-5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Extracted Characteristic Equation
              </h3>
              <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                Order n = {analysis.order}
              </span>
            </div>

            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0F19] p-3.5 flex flex-col gap-3 overflow-x-auto">
              <div className="text-slate-800 dark:text-slate-200 text-sm">
                <MathTex tex={analysis.transferFunctionLatex} displayMode />
              </div>

              <div className="border-t border-slate-200/80 dark:border-slate-800/80 pt-2.5 flex flex-col gap-2">
                {analysis.polarityNormalized && (
                  <div className="rounded-md border border-amber-500/35 bg-amber-500/10 px-2.5 py-2 flex flex-col gap-1.5">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-400">
                      <ArrowRightLeft className="w-3.5 h-3.5 shrink-0" />
                      <span>Normalized Polarity (multiplied by −1 so a₀ &gt; 0)</span>
                    </div>
                    <div className="text-[11px] text-slate-600 dark:text-slate-400 overflow-x-auto">
                      <span className="mr-1.5">Raw:</span>
                      <MathTex tex={`P_{\\text{raw}}(s) = ${analysis.rawCharPolyLatex}`} />
                    </div>
                  </div>
                )}

                {analysis.strippedLeadingZeros > 0 && (
                  <p className="text-[11px] text-sky-700 dark:text-[#38BDF8]">
                    Trimmed {analysis.strippedLeadingZeros} leading zero coefficient
                    {analysis.strippedLeadingZeros > 1 ? 's' : ''} so a₀ ≠ 0.
                  </p>
                )}

                <div className="text-sm text-slate-900 dark:text-slate-50 overflow-x-auto">
                  <MathTex tex={`P(s) = ${analysis.normCharPolyLatex}`} displayMode />
                </div>
              </div>
            </div>
          </section>

          {/* Section 4: Necessary Condition Pre-Check */}
          <section className="flex flex-col gap-2.5 border-t border-slate-100 dark:border-slate-800 pt-5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Necessary Conditions Pre-Check
              </h3>
              <span
                className={`text-xs font-semibold inline-flex items-center gap-1 ${
                  analysis.necessaryConditions.passed
                    ? 'text-emerald-600 dark:text-[#10B981]'
                    : 'text-rose-600 dark:text-[#F43F5E]'
                }`}
              >
                {analysis.necessaryConditions.passed ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Passed</span>
                  </>
                ) : (
                  <>
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>Failed (Not BIBO Stable)</span>
                  </>
                )}
              </span>
            </div>

            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B0F19] p-3 flex flex-col gap-2 text-xs">
              <div className="flex items-start justify-between gap-2">
                <span className="text-slate-600 dark:text-slate-300">
                  1. All coefficients strictly positive (<MathTex tex="a_i > 0" />)
                </span>
                <span
                  className={`font-mono font-medium shrink-0 ${
                    analysis.necessaryConditions.allPositive
                      ? 'text-emerald-600 dark:text-[#10B981]'
                      : 'text-rose-600 dark:text-[#F43F5E]'
                  }`}
                >
                  {analysis.necessaryConditions.allPositive ? 'PASS' : 'FAIL'}
                </span>
              </div>

              <div className="flex items-start justify-between gap-2">
                <span className="text-slate-600 dark:text-slate-300">
                  2. No missing powers of <MathTex tex="s" /> (<MathTex tex="a_i \neq 0" />)
                </span>
                <span
                  className={`font-mono font-medium shrink-0 ${
                    analysis.necessaryConditions.noMissingPowers
                      ? 'text-emerald-600 dark:text-[#10B981]'
                      : 'text-rose-600 dark:text-[#F43F5E]'
                  }`}
                >
                  {analysis.necessaryConditions.noMissingPowers ? 'PASS' : 'FAIL'}
                </span>
              </div>

              {!analysis.necessaryConditions.passed && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400 border-t border-slate-200/70 dark:border-slate-800 pt-2">
                  {analysis.necessaryConditions.negativePowers.length > 0 && (
                    <span>
                      Negative coeff at{' '}
                      {analysis.necessaryConditions.negativePowers
                        .map((p) => (p === 0 ? 's⁰' : `s^${p}`))
                        .join(', ')}
                      .{' '}
                    </span>
                  )}
                  {analysis.necessaryConditions.missingPowers.length > 0 && (
                    <span>
                      Missing term at{' '}
                      {analysis.necessaryConditions.missingPowers
                        .map((p) => (p === 0 ? 's⁰' : `s^${p}`))
                        .join(', ')}
                      .{' '}
                    </span>
                  )}
                  Full Routh table is still computed to count exact RHP poles.
                </p>
              )}
            </div>
          </section>

          {/* Section 5: Computed Poles & Zeros Reference List */}
          <section className="flex flex-col gap-2.5 border-t border-slate-100 dark:border-slate-800 pt-5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Computed Characteristic Poles
              </h3>
              <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                Aberth-Ehrlich
              </span>
            </div>

            {analysis.poles.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Order 0 system has no finite poles.
              </p>
            ) : (
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800/80 overflow-hidden bg-slate-50/50 dark:bg-[#0B0F19]">
                {analysis.poles.map((pole, idx) => {
                  const key = `pole-${idx}`;
                  const isHovered = hoveredRootKey === key;
                  const regionColor =
                    pole.region === 'RHP'
                      ? 'text-rose-600 dark:text-[#F43F5E]'
                      : pole.region === 'JW'
                        ? pole.multiplicity > 1
                          ? 'text-rose-600 dark:text-[#F43F5E]'
                          : 'text-amber-600 dark:text-[#F59E0B]'
                        : 'text-emerald-600 dark:text-[#10B981]';

                  return (
                    <div
                      key={key}
                      onMouseEnter={() => onHoverRoot(key)}
                      onMouseLeave={() => onHoverRoot(null)}
                      className={`flex items-center justify-between px-3 py-1.5 text-xs font-mono tabular-nums transition-colors cursor-default ${
                        isHovered
                          ? 'bg-sky-500/12 dark:bg-[#38BDF8]/15'
                          : 'hover:bg-slate-100/80 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <span className="text-slate-800 dark:text-slate-200">
                        p<sub>{idx + 1}</sub> = {formatComplexRoot(pole, 4)}
                        {pole.multiplicity > 1 && (
                          <span className="ml-1.5 text-rose-600 dark:text-[#F43F5E] font-semibold">
                            (×{pole.multiplicity})
                          </span>
                        )}
                      </span>
                      <span className={`font-semibold ${regionColor}`}>
                        {pole.region === 'JW' ? 'jω-axis' : pole.region}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            {analysis.zeros.length > 0 && (
              <div className="mt-1 flex flex-col gap-1.5">
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Finite Zeros of N(s)
                </span>
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800/80 overflow-hidden bg-slate-50/50 dark:bg-[#0B0F19]">
                  {analysis.zeros.map((z, idx) => {
                    const key = `zero-${idx}`;
                    const isHovered = hoveredRootKey === key;
                    return (
                      <div
                        key={key}
                        onMouseEnter={() => onHoverRoot(key)}
                        onMouseLeave={() => onHoverRoot(null)}
                        className={`flex items-center justify-between px-3 py-1.5 text-xs font-mono tabular-nums transition-colors cursor-default ${
                          isHovered
                            ? 'bg-sky-500/12 dark:bg-[#38BDF8]/15'
                            : 'hover:bg-slate-100/80 dark:hover:bg-slate-800/50'
                        }`}
                      >
                        <span className="text-slate-700 dark:text-slate-300">
                          z<sub>{idx + 1}</sub> = {formatComplexRoot(z, 4)}
                          {z.multiplicity > 1 && (
                            <span className="ml-1.5 text-sky-600 dark:text-[#38BDF8]">
                              (×{z.multiplicity})
                            </span>
                          )}
                        </span>
                        <span className="text-sky-600 dark:text-[#38BDF8] font-medium">Zero</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>
        </>
      )}
    </aside>
  );
};
