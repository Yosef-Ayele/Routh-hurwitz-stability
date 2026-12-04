import React, { useState, useMemo } from 'react';
import {
  RotateCw,
  Sigma,
  AlertTriangle,
  Pin,
  PinOff,
  Info,
} from 'lucide-react';
import { MathTex } from './MathTex';
import {
  RouthAnalysis,
  RouthCell,
  CellCoord,
  AuxiliaryPolynomialInfo,
} from '../math/routh';
import { formatComplexRoot } from '../math/roots';

interface RouthTableWorkspaceProps {
  analysis: RouthAnalysis;
  displayMode: 'exact' | 'decimal';
  onDisplayModeChange: (mode: 'exact' | 'decimal') => void;
}

function coordKey(c: CellCoord): string {
  return `${c.row}:${c.col}`;
}

export const RouthTableWorkspace: React.FC<RouthTableWorkspaceProps> = ({
  analysis,
  displayMode,
  onDisplayModeChange,
}) => {
  const [hoveredCoord, setHoveredCoord] = useState<CellCoord | null>(null);
  const [pinnedCoord, setPinnedCoord] = useState<CellCoord | null>(null);

  // Validate pinnedCoord against current analysis dimensions
  const validPinned = useMemo(() => {
    if (!pinnedCoord) return null;
    if (
      pinnedCoord.row < analysis.rows.length &&
      pinnedCoord.col < analysis.numCols
    ) {
      return pinnedCoord;
    }
    return null;
  }, [pinnedCoord, analysis.rows.length, analysis.numCols]);

  const activeCoord = validPinned ?? hoveredCoord;

  const activeCell: RouthCell | null = useMemo(() => {
    if (!activeCoord) return null;
    const row = analysis.rows[activeCoord.row];
    if (!row) return null;
    return row.cells[activeCoord.col] ?? null;
  }, [activeCoord, analysis.rows]);

  const parentSet = useMemo(() => {
    const set = new Set<string>();
    if (!activeCell) return set;
    for (const p of activeCell.formula.parents) {
      set.add(coordKey(p));
    }
    return set;
  }, [activeCell]);

  const handleCellClick = (row: number, col: number) => {
    if (validPinned && validPinned.row === row && validPinned.col === col) {
      setPinnedCoord(null);
    } else {
      setPinnedCoord({ row, col });
    }
  };

  const hasEpsilonColumn = analysis.rows.some((r) => r.firstColLimit.hasEpsilon);

  return (
    <div className="flex flex-col gap-5">
      {/* Main Routh Array Panel */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
        {/* Panel Header & Display Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Routh-Hurwitz Array
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              {analysis.verdict.signChanges} sign change
              {analysis.verdict.signChanges === 1 ? '' : 's'}
              {analysis.verdict.hasZeroPivot ? ' · Case A (ε-method)' : ''}
              {analysis.verdict.hasVanishingRow ? ' · Case B (Auxiliary A(s))' : ''}
            </span>
          </div>

          <div
            className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800"
            role="group"
            aria-label="Numeric display format"
          >
            <button
              type="button"
              onClick={() => onDisplayModeChange('exact')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                displayMode === 'exact'
                  ? 'bg-white dark:bg-[#1E293B] text-sky-700 dark:text-[#38BDF8] shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Exact / Symbolic ε
            </button>
            <button
              type="button"
              onClick={() => onDisplayModeChange('decimal')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                displayMode === 'decimal'
                  ? 'bg-white dark:bg-[#1E293B] text-sky-700 dark:text-[#38BDF8] shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Decimal Approx
            </button>
          </div>
        </div>

        {/* Interactive Formula Inspector Bar */}
        <div className="px-5 py-3 border-b border-slate-200/80 dark:border-slate-800/80 bg-slate-50/80 dark:bg-[#0B0F19]/80 min-h-[68px] flex flex-col justify-center">
          {activeCell ? (
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-mono font-semibold text-sky-700 dark:text-[#38BDF8]">
                    Cell (s^{activeCell.power}, Col {activeCell.col + 1})
                  </span>
                  <span className="text-slate-400 dark:text-slate-600">·</span>
                  <span className="text-slate-600 dark:text-slate-300">
                    {activeCell.formula.summary}
                  </span>
                </div>
                {validPinned && (
                  <button
                    type="button"
                    onClick={() => setPinnedCoord(null)}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-700 dark:text-[#38BDF8] hover:underline shrink-0 cursor-pointer"
                  >
                    <PinOff className="w-3 h-3" />
                    <span>Unpin</span>
                  </button>
                )}
              </div>
              <div className="text-sm text-slate-900 dark:text-slate-100 overflow-x-auto py-0.5">
                <MathTex
                  tex={
                    displayMode === 'exact'
                      ? activeCell.formula.exactLatex
                      : activeCell.formula.decimalLatex
                  }
                />
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
              <span>
                Hover or click any cell in the Routh table to inspect its exact determinant step,
                highlight its four parent entries above, or view{' '}
                <MathTex tex="dA(s)/ds" /> substitutions.
              </span>
              <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-mono text-slate-400 dark:text-slate-500 shrink-0">
                <Pin className="w-3 h-3" />
                Click to pin
              </span>
            </div>
          )}
        </div>

        {/* Structured Engineering Table */}
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D1321] text-left">
                <th className="py-2.5 pl-5 pr-3 text-xs font-semibold text-slate-600 dark:text-slate-400 w-24 whitespace-nowrap">
                  Row
                </th>
                <th className="py-2.5 px-4 text-xs font-semibold text-sky-700 dark:text-[#38BDF8] bg-sky-500/[0.06] dark:bg-[#38BDF8]/[0.07] border-x border-sky-500/20 dark:border-[#38BDF8]/20 whitespace-nowrap">
                  <div className="flex items-center justify-between gap-3">
                    <span>First Column (Sign Check)</span>
                    {hasEpsilonColumn && (
                      <span className="text-[11px] font-normal text-slate-500 dark:text-slate-400">
                        <MathTex tex="\lim_{\epsilon \to 0^+}" />
                      </span>
                    )}
                  </div>
                </th>
                {Array.from({ length: Math.max(0, analysis.numCols - 1) }).map((_, idx) => (
                  <th
                    key={idx}
                    className="py-2.5 px-4 text-xs font-semibold text-slate-600 dark:text-slate-400 font-mono whitespace-nowrap"
                  >
                    Col {idx + 2}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {analysis.rows.map((row) => {
                const isFirstColActive =
                  activeCoord?.row === row.rowIndex && activeCoord?.col === 0;
                const isFirstColParent = parentSet.has(coordKey({ row: row.rowIndex, col: 0 }));

                const signPillClass =
                  row.sign > 0
                    ? 'bg-emerald-500/12 text-emerald-700 dark:text-[#10B981] border-emerald-500/30'
                    : row.sign < 0
                      ? 'bg-rose-500/12 text-rose-700 dark:text-[#F43F5E] border-rose-500/30'
                      : 'bg-slate-500/12 text-slate-600 dark:text-slate-400 border-slate-400/30';

                return (
                  <React.Fragment key={row.rowIndex}>
                    {/* Visual Sign-Change Indicator Row between polarity flips */}
                    {row.signChangeFromPrev && (
                      <tr className="bg-rose-500/[0.06] dark:bg-[#F43F5E]/[0.08] border-y border-rose-500/25">
                        <td className="py-1 pl-5 pr-3 text-[11px] font-mono text-rose-600 dark:text-[#F43F5E]">
                          Δ sign
                        </td>
                        <td
                          colSpan={analysis.numCols}
                          className="py-1 px-4 border-l border-rose-500/25"
                        >
                          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-600 dark:text-[#F43F5E]">
                            <RotateCw className="w-3.5 h-3.5" />
                            <span>Sign Change</span>
                            <span className="font-normal text-rose-600/80 dark:text-rose-300/80 text-[11px]">
                              ({analysis.rows[row.rowIndex - 1]?.sign > 0 ? '+' : '−'} →{' '}
                              {row.sign > 0 ? '+' : '−'} between s^{row.power + 1} and s^{row.power})
                            </span>
                          </div>
                        </td>
                      </tr>
                    )}

                    <tr className="group transition-colors">
                      {/* Row Power Header */}
                      <td className="py-3 pl-5 pr-3 align-middle whitespace-nowrap bg-slate-50/40 dark:bg-[#0D1321]/40">
                        <div className="flex flex-col gap-0.5">
                          <span className="font-mono font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
                            <MathTex tex={`s^{${row.power}}`} />
                          </span>
                          {row.specialCase === 'zero-pivot' && (
                            <span className="text-[10px] font-medium text-amber-600 dark:text-[#F59E0B]">
                              ε-pivot
                            </span>
                          )}
                          {row.specialCase === 'vanishing-row' && (
                            <span className="text-[10px] font-medium text-sky-600 dark:text-[#38BDF8]">
                              dA{row.auxIndex}/ds
                            </span>
                          )}
                        </div>
                      </td>

                      {/* First Column (Sign-Check Column) */}
                      {(() => {
                        const cell = row.cells[0];
                        return (
                          <td
                            onMouseEnter={() => setHoveredCoord({ row: row.rowIndex, col: 0 })}
                            onMouseLeave={() => setHoveredCoord(null)}
                            onClick={() => handleCellClick(row.rowIndex, 0)}
                            className={`py-3 px-4 align-middle border-x cursor-pointer transition-colors ${
                              isFirstColActive
                                ? 'bg-sky-500/20 dark:bg-[#38BDF8]/22 border-sky-500 dark:border-[#38BDF8] ring-1 ring-inset ring-sky-500 dark:ring-[#38BDF8]'
                                : isFirstColParent
                                  ? 'bg-amber-500/15 dark:bg-amber-400/15 border-amber-500/50 ring-1 ring-inset ring-amber-500/60'
                                  : 'bg-sky-500/[0.03] dark:bg-[#38BDF8]/[0.04] border-sky-500/15 dark:border-[#38BDF8]/15 hover:bg-sky-500/10 dark:hover:bg-[#38BDF8]/10'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-4">
                              <div className="flex flex-col gap-0.5 min-w-0">
                                <span className="font-mono tabular-nums text-slate-900 dark:text-slate-50 font-medium">
                                  <MathTex
                                    tex={
                                      displayMode === 'exact'
                                        ? cell.exactLatex
                                        : cell.decimalLatex
                                    }
                                  />
                                </span>
                                {row.firstColLimit.hasEpsilon && (
                                  <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                                    <MathTex
                                      tex={`\\lim_{\\epsilon \\to 0^+} = ${row.firstColLimit.limitLatex}`}
                                    />
                                  </span>
                                )}
                              </div>

                              <span
                                className={`inline-flex items-center justify-center w-6 h-6 rounded-full border text-xs font-mono font-bold shrink-0 ${signPillClass}`}
                                title={`Limiting sign: ${row.sign > 0 ? 'Positive (+)' : row.sign < 0 ? 'Negative (−)' : 'Zero'}`}
                              >
                                {row.sign > 0 ? '+' : row.sign < 0 ? '−' : '0'}
                              </span>
                            </div>
                          </td>
                        );
                      })()}

                      {/* Remaining Columns */}
                      {row.cells.slice(1).map((cell) => {
                        const isActive =
                          activeCoord?.row === cell.row && activeCoord?.col === cell.col;
                        const isParent = parentSet.has(
                          coordKey({ row: cell.row, col: cell.col })
                        );
                        const isZeroCell = cell.exactLatex === '0';

                        return (
                          <td
                            key={cell.col}
                            onMouseEnter={() =>
                              setHoveredCoord({ row: cell.row, col: cell.col })
                            }
                            onMouseLeave={() => setHoveredCoord(null)}
                            onClick={() => handleCellClick(cell.row, cell.col)}
                            className={`py-3 px-4 align-middle font-mono tabular-nums cursor-pointer transition-colors whitespace-nowrap ${
                              isActive
                                ? 'bg-sky-500/18 dark:bg-[#38BDF8]/20 ring-1 ring-inset ring-sky-500 dark:ring-[#38BDF8] text-slate-900 dark:text-white'
                                : isParent
                                  ? 'bg-amber-500/15 dark:bg-amber-400/15 ring-1 ring-inset ring-amber-500/60 text-slate-900 dark:text-white'
                                  : isZeroCell
                                    ? 'text-slate-400 dark:text-slate-600 hover:bg-slate-100/70 dark:hover:bg-slate-800/50'
                                    : 'text-slate-800 dark:text-slate-200 hover:bg-slate-100/70 dark:hover:bg-slate-800/50'
                            }`}
                          >
                            <MathTex
                              tex={
                                displayMode === 'exact'
                                  ? cell.exactLatex
                                  : cell.decimalLatex
                              }
                            />
                          </td>
                        );
                      })}
                    </tr>
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Highlight Legend Footer */}
        <div className="px-5 py-2.5 border-t border-slate-100 dark:border-slate-800/80 bg-slate-50/50 dark:bg-[#0D1321]/50 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-sky-500/30 border border-sky-500" />
              Selected cell
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-amber-500/25 border border-amber-500" />
              Determinant / derivative parents
            </span>
          </div>
          <span className="font-mono">
            Exact rational BigInt arithmetic · zero floating-point drift
          </span>
        </div>
      </section>

      {/* Dedicated Auxiliary Polynomial Inspector (Special Case B) */}
      {analysis.auxiliaryPolynomials.length > 0 && (
        <AuxiliaryPolynomialInspector
          auxList={analysis.auxiliaryPolynomials}
          hasRepeatedJw={analysis.verdict.hasRepeatedJwPoles}
        />
      )}
    </div>
  );
};

interface AuxInspectorProps {
  auxList: AuxiliaryPolynomialInfo[];
  hasRepeatedJw: boolean;
}

const AuxiliaryPolynomialInspector: React.FC<AuxInspectorProps> = ({
  auxList,
  hasRepeatedJw,
}) => {
  return (
    <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <Sigma className="w-4 h-4 text-sky-600 dark:text-[#38BDF8]" />
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Auxiliary Polynomial Inspector (Special Case B)
          </h3>
        </div>
        <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
          {auxList.length} vanishing row{auxList.length === 1 ? '' : 's'} resolved
        </span>
      </div>

      {hasRepeatedJw && (
        <div className="mx-5 mt-4 rounded-lg border border-rose-500/35 bg-rose-500/10 px-4 py-3 flex items-start gap-2.5 text-xs text-rose-700 dark:text-rose-300">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600 dark:text-[#F43F5E]" />
          <div>
            <p className="font-semibold text-rose-800 dark:text-rose-200">
              Repeated jω-Axis Roots Detected — Unstable Boundary
            </p>
            <p className="mt-0.5 leading-relaxed">
              Consecutive vanishing rows / non-trivial <MathTex tex="\gcd(A(s), A'(s))" /> confirm
              multiplicity ≥ 2 roots on the imaginary axis. Even with 0 RHP sign changes, repeated
              imaginary poles induce unbounded <MathTex tex="t \sin(\omega t)" /> divergence.
            </p>
          </div>
        </div>
      )}

      <div className="p-5 flex flex-col gap-4">
        {auxList.map((aux) => {
          const symmetryNotes: string[] = [];
          if (aux.symmetry.jwPairs > 0) {
            symmetryNotes.push(
              `${aux.symmetry.jwPairs} jω-axis conjugate pair${aux.symmetry.jwPairs > 1 ? 's' : ''}`
            );
          }
          if (aux.symmetry.originMultiplicity > 0) {
            symmetryNotes.push(`origin root s = 0 (×${aux.symmetry.originMultiplicity})`);
          }
          if (aux.symmetry.realOppositePairs > 0) {
            symmetryNotes.push(
              `${aux.symmetry.realOppositePairs} real opposite pair${aux.symmetry.realOppositePairs > 1 ? 's' : ''} (±σ)`
            );
          }
          if (aux.symmetry.complexQuadruplets > 0) {
            symmetryNotes.push(
              `${aux.symmetry.complexQuadruplets} symmetric complex quadruplet${aux.symmetry.complexQuadruplets > 1 ? 's' : ''} (±σ ± jω)`
            );
          }

          return (
            <div
              key={aux.index}
              className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B0F19] p-4 flex flex-col gap-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    Auxiliary Polynomial <MathTex tex={`A_{${aux.index}}(s)`} />
                  </span>
                  <span className="text-slate-400">·</span>
                  <span className="text-slate-500 dark:text-slate-400">
                    Built from row <MathTex tex={`s^{${aux.sourcePower}}`} /> to replace vanishing
                    row <MathTex tex={`s^{${aux.replacedPower}}`} />
                  </span>
                </div>
                <span className="text-xs font-mono text-sky-700 dark:text-[#38BDF8]">
                  deg {aux.sourcePower} · {aux.subtableJwCount} jω-axis · {aux.subtableRhpCount}{' '}
                  RHP / {aux.subtableRhpCount} LHP
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                <div className="rounded-md border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#111827] px-3 py-2.5 overflow-x-auto">
                  <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                    Auxiliary Equation
                  </div>
                  <MathTex tex={`A_{${aux.index}}(s) = ${aux.polyLatex} = 0`} />
                </div>

                <div className="rounded-md border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#111827] px-3 py-2.5 overflow-x-auto">
                  <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                    Derivative Substituted into Row <MathTex tex={`s^{${aux.replacedPower}}`} />
                  </div>
                  <MathTex
                    tex={`\\frac{dA_{${aux.index}}(s)}{ds} = ${aux.derivLatex}`}
                  />
                </div>
              </div>

              {/* Computed Roots of A(s) = 0 */}
              <div className="flex flex-col gap-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-slate-700 dark:text-slate-300">
                    Roots of <MathTex tex={`A_{${aux.index}}(s) = 0`} />
                  </span>
                  {symmetryNotes.length > 0 && (
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      Symmetry: {symmetryNotes.join(' · ')}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  {aux.roots.map((r, i) => {
                    const isRepeatedJw = r.region === 'JW' && r.multiplicity > 1;
                    const tone =
                      r.region === 'RHP' || isRepeatedJw
                        ? 'border-rose-500/35 text-rose-700 dark:text-[#F43F5E] bg-rose-500/8'
                        : r.region === 'JW'
                          ? 'border-amber-500/35 text-amber-700 dark:text-[#F59E0B] bg-amber-500/8'
                          : 'border-emerald-500/35 text-emerald-700 dark:text-[#10B981] bg-emerald-500/8';

                    return (
                      <span
                        key={i}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border font-mono text-xs tabular-nums ${tone}`}
                      >
                        <span>s = {formatComplexRoot(r, 4)}</span>
                        {r.multiplicity > 1 && (
                          <span className="font-bold">×{r.multiplicity}</span>
                        )}
                      </span>
                    );
                  })}
                </div>
              </div>

              {aux.hasRepeatedRoots && (
                <div className="text-[11px] text-amber-700 dark:text-amber-400 flex items-center gap-1.5">
                  <Info className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    Square-free check: <MathTex tex={`\\gcd(A_${aux.index}, A'_${aux.index})`} />{' '}
                    has degree &gt; 0 (repeated roots confirmed algebraically).
                  </span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
};
