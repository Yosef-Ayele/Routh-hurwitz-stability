import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  ZoomIn,
  ZoomOut,
  Maximize2,
  CheckCircle2,
} from 'lucide-react';
import { RouthAnalysis } from '../math/routh';
import { ComputedRoot, formatComplexRoot } from '../math/roots';

interface VerdictAndSPlaneProps {
  analysis: RouthAnalysis;
  hoveredRootKey: string | null;
  onHoverRoot: (key: string | null) => void;
  section?: 'all' | 'verdict' | 'splane';
}

function niceTickStep(span: number, targetTicks = 6): number {
  if (span <= 0 || !Number.isFinite(span)) return 1;
  const rough = span / targetTicks;
  const pow10 = Math.pow(10, Math.floor(Math.log10(rough)));
  const norm = rough / pow10;
  if (norm < 1.5) return 1 * pow10;
  if (norm < 3.5) return 2 * pow10;
  if (norm < 7.5) return 5 * pow10;
  return 10 * pow10;
}

function formatAxisTick(v: number): string {
  if (Math.abs(v) < 1e-10) return '0';
  if (Math.abs(v) >= 1000 || Math.abs(v) < 0.01) return v.toExponential(1);
  return Number(v.toFixed(3)).toString();
}

export const VerdictAndSPlane: React.FC<VerdictAndSPlaneProps> = ({
  analysis,
  hoveredRootKey,
  onHoverRoot,
  section = 'all',
}) => {
  const { verdict, poles, zeros } = analysis;

  // Interactive s-plane viewport state
  const [zoomFactor, setZoomFactor] = useState(1);
  const [panOffset, setPanOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [showZeros, setShowZeros] = useState(true);
  const [cursorCoords, setCursorCoords] = useState<{ re: number; im: number } | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef<{ clientX: number; clientY: number; panX: number; panY: number } | null>(
    null
  );

  // Auto-fit when characteristic polynomial changes
  useEffect(() => {
    setZoomFactor(1);
    setPanOffset({ x: 0, y: 0 });
  }, [analysis.normCharPolyLatex]);

  // Auto-fit base half-span from poles and zeros
  const baseHalfSpan = useMemo(() => {
    let maxAbs = 2.5;
    for (const p of poles) {
      maxAbs = Math.max(maxAbs, Math.abs(p.re), Math.abs(p.im));
    }
    if (showZeros) {
      for (const z of zeros) {
        maxAbs = Math.max(maxAbs, Math.abs(z.re), Math.abs(z.im));
      }
    }
    return Math.max(2.5, maxAbs * 1.32);
  }, [poles, zeros, showZeros]);

  // Reset zoom/pan when polynomial changes significantly? Keep manual control + explicit Reset button.
  const halfSpan = baseHalfSpan / zoomFactor;

  const SVG_W = 680;
  const SVG_H = 380;
  const PAD = 42;
  const plotW = SVG_W - PAD * 2;
  const plotH = SVG_H - PAD * 2;
  const aspect = plotW / plotH;

  const xHalf = halfSpan * aspect;
  const yHalf = halfSpan;

  const xMin = panOffset.x - xHalf;
  const xMax = panOffset.x + xHalf;
  const yMin = panOffset.y - yHalf;
  const yMax = panOffset.y + yHalf;

  const toSvgX = (re: number) => PAD + ((re - xMin) / (xMax - xMin)) * plotW;
  const toSvgY = (im: number) => PAD + ((yMax - im) / (yMax - yMin)) * plotH;
  const toMathX = (sx: number) => xMin + ((sx - PAD) / plotW) * (xMax - xMin);
  const toMathY = (sy: number) => yMax - ((sy - PAD) / plotH) * (yMax - yMin);

  const axisX = toSvgX(0);
  const axisY = toSvgY(0);

  const stepX = niceTickStep(xMax - xMin, 8);
  const stepY = niceTickStep(yMax - yMin, 6);

  const xTicks: number[] = [];
  const xStart = Math.ceil(xMin / stepX) * stepX;
  for (let v = xStart; v <= xMax + stepX * 1e-6; v += stepX) {
    xTicks.push(Math.abs(v) < 1e-10 ? 0 : v);
  }

  const yTicks: number[] = [];
  const yStart = Math.ceil(yMin / stepY) * stepY;
  for (let v = yStart; v <= yMax + stepY * 1e-6; v += stepY) {
    yTicks.push(Math.abs(v) < 1e-10 ? 0 : v);
  }

  const handleResetView = () => {
    setZoomFactor(1);
    setPanOffset({ x: 0, y: 0 });
  };

  const handleWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.18 : 1 / 1.18;
    setZoomFactor((prev) => Math.min(25, Math.max(0.2, prev * factor)));
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    dragStartRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      panX: panOffset.x,
      panY: panOffset.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const sx = ((e.clientX - rect.left) / rect.width) * SVG_W;
    const sy = ((e.clientY - rect.top) / rect.height) * SVG_H;
    setCursorCoords({ re: toMathX(sx), im: toMathY(sy) });

    if (isDragging && dragStartRef.current) {
      const dxPx = ((e.clientX - dragStartRef.current.clientX) / rect.width) * SVG_W;
      const dyPx = ((e.clientY - dragStartRef.current.clientY) / rect.height) * SVG_H;
      const dxMath = (dxPx / plotW) * (xMax - xMin);
      const dyMath = (dyPx / plotH) * (yMax - yMin);
      setPanOffset({
        x: dragStartRef.current.panX - dxMath,
        y: dragStartRef.current.panY + dyMath,
      });
    }
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (isDragging) {
      e.currentTarget.releasePointerCapture(e.pointerId);
      setIsDragging(false);
      dragStartRef.current = null;
    }
  };

  // Verdict color theme
  const verdictStyles = {
    stable: {
      container:
        'border-emerald-500/35 bg-emerald-500/[0.07] dark:bg-[#10B981]/[0.09]',
      icon: 'text-emerald-600 dark:text-[#10B981]',
      title: 'text-emerald-800 dark:text-emerald-300',
      subtitle: 'text-emerald-700/90 dark:text-emerald-200/90',
      IconComp: ShieldCheck,
    },
    marginal: {
      container:
        'border-amber-500/35 bg-amber-500/[0.08] dark:bg-[#F59E0B]/[0.10]',
      icon: 'text-amber-600 dark:text-[#F59E0B]',
      title: 'text-amber-800 dark:text-amber-300',
      subtitle: 'text-amber-700/90 dark:text-amber-200/90',
      IconComp: AlertTriangle,
    },
    unstable: {
      container:
        'border-rose-500/35 bg-rose-500/[0.07] dark:bg-[#F43F5E]/[0.09]',
      icon: 'text-rose-600 dark:text-[#F43F5E]',
      title: 'text-rose-800 dark:text-rose-300',
      subtitle: 'text-rose-700/90 dark:text-rose-200/90',
      IconComp: ShieldAlert,
    },
  }[verdict.kind];

  const VerdictIcon = verdictStyles.IconComp;

  // Find active hovered root for tooltip readout
  const hoveredInfo: { type: 'Pole' | 'Zero'; index: number; root: ComputedRoot } | null =
    useMemo(() => {
      if (!hoveredRootKey) return null;
      const [kind, idxStr] = hoveredRootKey.split('-');
      const idx = parseInt(idxStr, 10);
      if (kind === 'pole' && poles[idx]) {
        return { type: 'Pole', index: idx + 1, root: poles[idx] };
      }
      if (kind === 'zero' && zeros[idx]) {
        return { type: 'Zero', index: idx + 1, root: zeros[idx] };
      }
      return null;
    }, [hoveredRootKey, poles, zeros]);

  // Clamp regions for LHP / RHP background rects inside plot bounds
  const lhpRectRight = Math.max(PAD, Math.min(PAD + plotW, axisX));
  const rhpRectLeft = Math.max(PAD, Math.min(PAD + plotW, axisX));

  const showVerdict = section === 'all' || section === 'verdict';
  const showSPlane = section === 'all' || section === 'splane';

  return (
    <div className="flex flex-col gap-5">
      {showVerdict && (
        <>
          {/* 1. Comprehensive Stability Verdict Banner */}
      <section className={`rounded-xl border p-5 ${verdictStyles.container}`}>
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <VerdictIcon className={`w-6 h-6 shrink-0 mt-0.5 ${verdictStyles.icon}`} />
            <div className="flex flex-col gap-1">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <h2 className={`text-lg font-bold tracking-tight ${verdictStyles.title}`}>
                  {verdict.title}
                </h2>
                <span className={`text-xs font-medium ${verdictStyles.subtitle}`}>
                  {verdict.subtitle}
                </span>
              </div>
              <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed max-w-3xl">
                {verdict.detail}
              </p>
            </div>
          </div>

          <div className="shrink-0 flex items-center gap-1.5 text-xs font-mono text-slate-600 dark:text-slate-300">
            <CheckCircle2
              className={`w-4 h-4 shrink-0 ${
                verdict.numericVerification.matchesRouth
                  ? 'text-emerald-600 dark:text-[#10B981]'
                  : 'text-amber-500'
              }`}
            />
            <span className="whitespace-nowrap">
              {verdict.numericVerification.matchesRouth
                ? 's-Plane Verified'
                : 'Numeric Check Active'}
            </span>
          </div>
        </div>
      </section>

      {/* 2. Pole Distribution Breakdown Strip (4 KPI Cards) */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] px-4 py-3.5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Total Order (n)</div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-2xl font-mono font-bold tabular-nums text-slate-900 dark:text-slate-50">
              {verdict.order}
            </span>
            <span className="text-xs font-mono text-slate-400 dark:text-slate-500">
              pole{verdict.order === 1 ? '' : 's'}
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] px-4 py-3.5">
          <div className="text-xs text-slate-500 dark:text-slate-400">RHP Poles (σ &gt; 0)</div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span
              className={`text-2xl font-mono font-bold tabular-nums ${
                verdict.rhpPoles > 0
                  ? 'text-rose-600 dark:text-[#F43F5E]'
                  : 'text-slate-900 dark:text-slate-50'
              }`}
            >
              {verdict.rhpPoles}
            </span>
            <span className="text-xs font-mono text-slate-400 dark:text-slate-500">
              {verdict.signChanges} sign Δ
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] px-4 py-3.5">
          <div className="text-xs text-slate-500 dark:text-slate-400">LHP Poles (σ &lt; 0)</div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-2xl font-mono font-bold tabular-nums text-emerald-600 dark:text-[#10B981]">
              {verdict.lhpPoles}
            </span>
            <span className="text-xs font-mono text-slate-400 dark:text-slate-500">damped</span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] px-4 py-3.5">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            jω-Axis Poles (σ = 0)
          </div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span
              className={`text-2xl font-mono font-bold tabular-nums ${
                verdict.hasRepeatedJwPoles
                  ? 'text-rose-600 dark:text-[#F43F5E]'
                  : verdict.jwPoles > 0
                    ? 'text-amber-600 dark:text-[#F59E0B]'
                    : 'text-slate-900 dark:text-slate-50'
              }`}
            >
              {verdict.jwPoles}
            </span>
            <span className="text-xs font-mono text-slate-400 dark:text-slate-500">
              {verdict.hasRepeatedJwPoles
                ? 'repeated'
                : verdict.jwPoles > 0
                  ? 'simple'
                  : 'boundary'}
            </span>
          </div>
        </div>
      </section>
        </>
      )}

      {/* 3. Synchronized Complex s-Plane Verification Plot */}
      {showSPlane && (
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Complex s-Plane Pole-Zero Map
            </h3>
            <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
              × Poles ({verdict.order}) · ○ Zeros ({zeros.reduce((acc, z) => acc + z.multiplicity, 0)})
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {zeros.length > 0 && (
              <button
                type="button"
                onClick={() => setShowZeros((s) => !s)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                  showZeros
                    ? 'border-sky-500/50 bg-sky-500/10 text-sky-700 dark:text-[#38BDF8]'
                    : 'border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400'
                }`}
              >
                Zeros {showZeros ? 'On' : 'Off'}
              </button>
            )}
            <button
              type="button"
              onClick={() => setZoomFactor((z) => Math.min(25, z * 1.35))}
              className="p-1.5 rounded-md border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              title="Zoom in"
              aria-label="Zoom in s-plane"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setZoomFactor((z) => Math.max(0.2, z / 1.35))}
              className="p-1.5 rounded-md border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              title="Zoom out"
              aria-label="Zoom out s-plane"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleResetView}
              className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              title="Reset zoom and pan"
            >
              <Maximize2 className="w-3 h-3" />
              <span>Fit</span>
            </button>
          </div>
        </div>

        {/* Interactive SVG Canvas */}
        <div className="relative bg-slate-50/60 dark:bg-[#0B0F19] select-none">
          <svg
            viewBox={`0 0 ${SVG_W} ${SVG_H}`}
            className={`w-full h-[340px] sm:h-[380px] block ${
              isDragging ? 'cursor-grabbing' : 'cursor-crosshair'
            }`}
            onWheel={handleWheel}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={() => {
              setCursorCoords(null);
              setIsDragging(false);
            }}
          >
            <defs>
              <clipPath id="splane-plot-clip">
                <rect x={PAD} y={PAD} width={plotW} height={plotH} />
              </clipPath>
            </defs>

            {/* LHP (Stable) & RHP (Unstable) tinted regions */}
            <g clipPath="url(#splane-plot-clip)">
              {lhpRectRight > PAD && (
                <rect
                  x={PAD}
                  y={PAD}
                  width={lhpRectRight - PAD}
                  height={plotH}
                  className="fill-emerald-500/[0.06] dark:fill-[#10B981]/[0.06]"
                />
              )}
              {rhpRectLeft < PAD + plotW && (
                <rect
                  x={rhpRectLeft}
                  y={PAD}
                  width={PAD + plotW - rhpRectLeft}
                  height={plotH}
                  className="fill-rose-500/[0.06] dark:fill-[#F43F5E]/[0.07]"
                />
              )}

              {/* Gridlines */}
              {xTicks.map((v) => {
                const sx = toSvgX(v);
                return (
                  <line
                    key={`gx-${v}`}
                    x1={sx}
                    y1={PAD}
                    x2={sx}
                    y2={PAD + plotH}
                    className="stroke-slate-300/60 dark:stroke-slate-800"
                    strokeWidth={1}
                  />
                );
              })}
              {yTicks.map((v) => {
                const sy = toSvgY(v);
                return (
                  <line
                    key={`gy-${v}`}
                    x1={PAD}
                    y1={sy}
                    x2={PAD + plotW}
                    y2={sy}
                    className="stroke-slate-300/60 dark:stroke-slate-800"
                    strokeWidth={1}
                  />
                );
              })}

              {/* Real Axis (σ) & Imaginary Axis (jω) */}
              {axisY >= PAD && axisY <= PAD + plotH && (
                <line
                  x1={PAD}
                  y1={axisY}
                  x2={PAD + plotW}
                  y2={axisY}
                  className="stroke-slate-500 dark:stroke-slate-400"
                  strokeWidth={1.25}
                />
              )}
              {axisX >= PAD && axisX <= PAD + plotW && (
                <line
                  x1={axisX}
                  y1={PAD}
                  x2={axisX}
                  y2={PAD + plotH}
                  className="stroke-amber-600/70 dark:stroke-[#F59E0B]/70"
                  strokeWidth={1.5}
                  strokeDasharray="4 3"
                />
              )}

              {/* Region labels */}
              {lhpRectRight - PAD > 95 && (
                <text
                  x={PAD + 10}
                  y={PAD + 18}
                  className="fill-emerald-700/75 dark:fill-[#10B981]/70 text-[10px] font-mono font-semibold"
                >
                  LHP · STABLE (Re &lt; 0)
                </text>
              )}
              {PAD + plotW - rhpRectLeft > 110 && (
                <text
                  x={PAD + plotW - 10}
                  y={PAD + 18}
                  textAnchor="end"
                  className="fill-rose-700/75 dark:fill-[#F43F5E]/75 text-[10px] font-mono font-semibold"
                >
                  RHP · UNSTABLE (Re &gt; 0)
                </text>
              )}

              {/* Zeros (○) */}
              {showZeros &&
                zeros.map((z, idx) => {
                  const sx = toSvgX(z.re);
                  const sy = toSvgY(z.im);
                  const key = `zero-${idx}`;
                  const isHovered = hoveredRootKey === key;
                  return (
                    <g
                      key={key}
                      transform={`translate(${sx}, ${sy})`}
                      onMouseEnter={() => onHoverRoot(key)}
                      onMouseLeave={() => onHoverRoot(null)}
                      className="cursor-pointer"
                    >
                      <circle r={isHovered ? 13 : 10} fill="transparent" />
                      <circle
                        r={isHovered ? 7 : 5.5}
                        fill="none"
                        className="stroke-sky-600 dark:stroke-[#38BDF8]"
                        strokeWidth={isHovered ? 2.5 : 2}
                      />
                      {z.multiplicity > 1 && (
                        <text
                          x={8}
                          y={-6}
                          className="fill-sky-600 dark:fill-[#38BDF8] text-[10px] font-mono font-bold"
                        >
                          ×{z.multiplicity}
                        </text>
                      )}
                    </g>
                  );
                })}

              {/* Poles (×) */}
              {poles.map((p, idx) => {
                const sx = toSvgX(p.re);
                const sy = toSvgY(p.im);
                const key = `pole-${idx}`;
                const isHovered = hoveredRootKey === key;
                const sz = isHovered ? 7.5 : 5.5;
                const isRepeatedJw = p.region === 'JW' && p.multiplicity > 1;
                const strokeClass =
                  p.region === 'RHP' || isRepeatedJw
                    ? 'stroke-rose-600 dark:stroke-[#F43F5E]'
                    : p.region === 'JW'
                      ? 'stroke-amber-600 dark:stroke-[#F59E0B]'
                      : 'stroke-emerald-600 dark:stroke-[#10B981]';
                const fillClass =
                  p.region === 'RHP' || isRepeatedJw
                    ? 'fill-rose-600 dark:fill-[#F43F5E]'
                    : p.region === 'JW'
                      ? 'fill-amber-600 dark:fill-[#F59E0B]'
                      : 'fill-emerald-600 dark:fill-[#10B981]';

                return (
                  <g
                    key={key}
                    transform={`translate(${sx}, ${sy})`}
                    onMouseEnter={() => onHoverRoot(key)}
                    onMouseLeave={() => onHoverRoot(null)}
                    className="cursor-pointer"
                  >
                    <circle r={13} fill="transparent" />
                    {isHovered && (
                      <circle
                        r={12}
                        className={`${strokeClass} opacity-35`}
                        fill="none"
                        strokeWidth={1.5}
                      />
                    )}
                    <line
                      x1={-sz}
                      y1={-sz}
                      x2={sz}
                      y2={sz}
                      className={strokeClass}
                      strokeWidth={isHovered ? 2.8 : 2.2}
                      strokeLinecap="round"
                    />
                    <line
                      x1={-sz}
                      y1={sz}
                      x2={sz}
                      y2={-sz}
                      className={strokeClass}
                      strokeWidth={isHovered ? 2.8 : 2.2}
                      strokeLinecap="round"
                    />
                    {p.multiplicity > 1 && (
                      <text
                        x={8}
                        y={-6}
                        className={`${fillClass} text-[10px] font-mono font-bold`}
                      >
                        ×{p.multiplicity}
                      </text>
                    )}
                  </g>
                );
              })}
            </g>

            {/* Plot frame */}
            <rect
              x={PAD}
              y={PAD}
              width={plotW}
              height={plotH}
              fill="none"
              className="stroke-slate-300 dark:stroke-slate-700"
              strokeWidth={1}
            />

            {/* X-axis tick labels */}
            {xTicks.map((v) => {
              const sx = toSvgX(v);
              if (sx < PAD + 10 || sx > PAD + plotW - 10) return null;
              return (
                <text
                  key={`xl-${v}`}
                  x={sx}
                  y={PAD + plotH + 16}
                  textAnchor="middle"
                  className="fill-slate-500 dark:fill-slate-400 text-[10px] font-mono"
                >
                  {formatAxisTick(v)}
                </text>
              );
            })}

            {/* Y-axis tick labels */}
            {yTicks.map((v) => {
              const sy = toSvgY(v);
              if (sy < PAD + 8 || sy > PAD + plotH - 8) return null;
              return (
                <text
                  key={`yl-${v}`}
                  x={PAD - 6}
                  y={sy + 3}
                  textAnchor="end"
                  className="fill-slate-500 dark:fill-slate-400 text-[10px] font-mono"
                >
                  {v === 0 ? '0' : `${formatAxisTick(v)}j`}
                </text>
              );
            })}

            {/* Axis Titles */}
            <text
              x={PAD + plotW / 2}
              y={SVG_H - 6}
              textAnchor="middle"
              className="fill-slate-500 dark:fill-slate-400 text-[11px] font-mono"
            >
              Real Axis σ = Re(s)
            </text>
            <text
              x={14}
              y={PAD + plotH / 2}
              textAnchor="middle"
              transform={`rotate(-90, 14, ${PAD + plotH / 2})`}
              className="fill-slate-500 dark:fill-slate-400 text-[11px] font-mono"
            >
              Imaginary Axis jω = Im(s)
            </text>
          </svg>

          {/* Live HUD: hovered root or cursor coordinates */}
          <div className="pointer-events-none absolute bottom-3 right-3 rounded-md border border-slate-200 dark:border-slate-700/80 bg-white/90 dark:bg-[#111827]/90 backdrop-blur-xs px-2.5 py-1 text-[11px] font-mono tabular-nums text-slate-700 dark:text-slate-200">
            {hoveredInfo ? (
              <span>
                {hoveredInfo.type} {hoveredInfo.index}: s = {formatComplexRoot(hoveredInfo.root, 4)}
                {hoveredInfo.root.multiplicity > 1 ? ` (×${hoveredInfo.root.multiplicity})` : ''}
              </span>
            ) : cursorCoords ? (
              <span>
                s = {cursorCoords.re.toFixed(2)} {cursorCoords.im >= 0 ? '+' : '−'}{' '}
                {Math.abs(cursorCoords.im).toFixed(2)}j
              </span>
            ) : (
              <span className="text-slate-500 dark:text-slate-400">
                Scroll to zoom · Drag to pan
              </span>
            )}
          </div>
        </div>

        {/* Footer verification bar */}
        <div className="px-5 py-2.5 border-t border-slate-100 dark:border-slate-800/80 bg-slate-50/50 dark:bg-[#0D1321]/50 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-4 text-[11px] text-slate-600 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="font-mono font-bold text-emerald-600 dark:text-[#10B981]">×</span>
              LHP Pole
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="font-mono font-bold text-amber-600 dark:text-[#F59E0B]">×</span>
              Simple jω Pole
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="font-mono font-bold text-rose-600 dark:text-[#F43F5E]">×</span>
              RHP / Repeated jω Pole
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="font-mono font-bold text-sky-600 dark:text-[#38BDF8]">○</span>
              Zero
            </span>
          </div>

          <span className="text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-300">
            Routh RHP ({verdict.rhpPoles}) = Plotted RHP ({verdict.numericVerification.rhp})
          </span>
        </div>
      </section>
      )}
    </div>
  );
};
