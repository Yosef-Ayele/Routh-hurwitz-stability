import {
  Rational,
  RAT_ZERO,
  RAT_ONE,
  rat,
  ratAdd,
  ratSub,
  ratMul,
  ratDiv,
  ratNeg,
  ratIsZero,
  ratSign,
  ratToNumber,
  ratToLatex,
  gcdBigInt,
  lcmBigInt,
  absBigInt,
  formatDecimal,
} from './rational';

/**
 * Univariate polynomial over Q in ascending powers:
 * coeffs[k] is the coefficient of x^k.
 * Trailing zeros are always trimmed; zero polynomial is [].
 */
export type QPoly = Rational[];

export function qPolyTrim(p: QPoly): QPoly {
  let end = p.length;
  while (end > 0 && ratIsZero(p[end - 1])) {
    end--;
  }
  return p.slice(0, end);
}

export function qPolyDegree(p: QPoly): number {
  return p.length - 1;
}

export function qPolyIsZero(p: QPoly): boolean {
  return p.length === 0;
}

export function qPolyAdd(a: QPoly, b: QPoly): QPoly {
  const len = Math.max(a.length, b.length);
  const res: Rational[] = [];
  for (let i = 0; i < len; i++) {
    res.push(ratAdd(a[i] ?? RAT_ZERO, b[i] ?? RAT_ZERO));
  }
  return qPolyTrim(res);
}

export function qPolySub(a: QPoly, b: QPoly): QPoly {
  const len = Math.max(a.length, b.length);
  const res: Rational[] = [];
  for (let i = 0; i < len; i++) {
    res.push(ratSub(a[i] ?? RAT_ZERO, b[i] ?? RAT_ZERO));
  }
  return qPolyTrim(res);
}

export function qPolyNeg(a: QPoly): QPoly {
  return a.map(ratNeg);
}

export function qPolyScale(a: QPoly, s: Rational): QPoly {
  if (ratIsZero(s) || a.length === 0) return [];
  return qPolyTrim(a.map((c) => ratMul(c, s)));
}

export function qPolyMul(a: QPoly, b: QPoly): QPoly {
  if (a.length === 0 || b.length === 0) return [];
  const res: Rational[] = Array(a.length + b.length - 1).fill(RAT_ZERO);
  for (let i = 0; i < a.length; i++) {
    if (ratIsZero(a[i])) continue;
    for (let j = 0; j < b.length; j++) {
      if (ratIsZero(b[j])) continue;
      res[i + j] = ratAdd(res[i + j], ratMul(a[i], b[j]));
    }
  }
  return qPolyTrim(res);
}

export function qPolyMakeMonic(a: QPoly): QPoly {
  const trimmed = qPolyTrim(a);
  if (trimmed.length === 0) return [];
  const lc = trimmed[trimmed.length - 1];
  return trimmed.map((c) => ratDiv(c, lc));
}

export function qPolyDivMod(a: QPoly, b: QPoly): { q: QPoly; r: QPoly } {
  const divisor = qPolyTrim(b);
  if (divisor.length === 0) {
    throw new Error('Polynomial division by zero');
  }
  let rem = qPolyTrim(a).slice();
  const degB = divisor.length - 1;
  const lcB = divisor[degB];

  if (rem.length - 1 < degB) {
    return { q: [], r: rem };
  }

  const q: Rational[] = Array(rem.length - degB).fill(RAT_ZERO);
  while (rem.length > 0 && rem.length - 1 >= degB) {
    const degR = rem.length - 1;
    const shift = degR - degB;
    const factor = ratDiv(rem[degR], lcB);
    q[shift] = factor;
    for (let i = 0; i <= degB; i++) {
      rem[shift + i] = ratSub(rem[shift + i], ratMul(factor, divisor[i]));
    }
    rem = qPolyTrim(rem);
  }
  return { q: qPolyTrim(q), r: rem };
}

export function qPolyGcd(a: QPoly, b: QPoly): QPoly {
  let x = qPolyMakeMonic(a);
  let y = qPolyMakeMonic(b);
  if (x.length === 0) return y;
  if (y.length === 0) return x;
  while (y.length > 0) {
    const { r } = qPolyDivMod(x, y);
    x = y;
    y = qPolyMakeMonic(r);
  }
  return qPolyMakeMonic(x);
}

export function qPolyDerivative(p: QPoly): QPoly {
  if (p.length <= 1) return [];
  const res: Rational[] = [];
  for (let i = 1; i < p.length; i++) {
    res.push(ratMul(p[i], rat(i)));
  }
  return qPolyTrim(res);
}

/**
 * Exact square-free decomposition over Q:
 * P(x) = c * prod_i (factor_i)^(multiplicity_i)
 * Each returned factor is monic, square-free (only simple roots), with degree >= 1.
 */
export interface SquareFreeFactor {
  poly: QPoly; // ascending powers, monic
  multiplicity: number;
}

export function qPolySquareFreeFactors(p: QPoly): SquareFreeFactor[] {
  const f = qPolyMakeMonic(p);
  if (f.length <= 1) return [];

  // Yun's / repeated GCD square-free factorization
  const df = qPolyDerivative(f);
  let g = qPolyGcd(f, df);
  let w = qPolyDivMod(f, g).q; // product of all distinct irreducible factors once

  const results: SquareFreeFactor[] = [];
  let i = 1;
  while (w.length > 1) {
    const y = qPolyGcd(w, g);
    const z = qPolyDivMod(w, y).q; // factors of exact multiplicity i
    if (z.length > 1) {
      results.push({ poly: qPolyMakeMonic(z), multiplicity: i });
    }
    w = y;
    g = qPolyDivMod(g, y).q;
    i++;
  }
  return results;
}

/**
 * Symbolic rational function of positive infinitesimal epsilon:
 * R(ε) = num(ε) / den(ε), where num and den are integer-normalized QPolys.
 */
export interface EpsExpr {
  readonly num: QPoly; // ascending powers of ε, integer coefficients
  readonly den: QPoly; // ascending powers of ε, integer coefficients, non-zero
}

function normalizeEpsFraction(rawNum: QPoly, rawDen: QPoly): EpsExpr {
  const nTrim = qPolyTrim(rawNum);
  const dTrim = qPolyTrim(rawDen);

  if (dTrim.length === 0) {
    throw new Error('Zero denominator in EpsExpr');
  }
  if (nTrim.length === 0) {
    return { num: [], den: [RAT_ONE] };
  }

  // Cancel common polynomial GCD in ε
  const g = qPolyGcd(nTrim, dTrim);
  const num = g.length > 1 ? qPolyDivMod(nTrim, g).q : nTrim;
  const den = g.length > 1 ? qPolyDivMod(dTrim, g).q : dTrim;

  // Clear rational denominators across both num and den
  let commonDen = 1n;
  for (const c of num) commonDen = lcmBigInt(commonDen, c.den);
  for (const c of den) commonDen = lcmBigInt(commonDen, c.den);

  let intNum = num.map((c) => (c.num * commonDen) / c.den);
  let intDen = den.map((c) => (c.num * commonDen) / c.den);

  // Divide by overall integer GCD
  let overallGcd = 0n;
  for (const v of intNum) {
    if (v !== 0n) overallGcd = overallGcd === 0n ? absBigInt(v) : gcdBigInt(overallGcd, v);
  }
  for (const v of intDen) {
    if (v !== 0n) overallGcd = overallGcd === 0n ? absBigInt(v) : gcdBigInt(overallGcd, v);
  }
  if (overallGcd > 1n) {
    intNum = intNum.map((v) => v / overallGcd);
    intDen = intDen.map((v) => v / overallGcd);
  }

  // Ensure highest-degree coefficient of den is positive
  const denLead = intDen[intDen.length - 1];
  if (denLead < 0n) {
    intNum = intNum.map((v) => -v);
    intDen = intDen.map((v) => -v);
  }

  return {
    num: qPolyTrim(intNum.map((v) => ({ num: v, den: 1n }))),
    den: qPolyTrim(intDen.map((v) => ({ num: v, den: 1n }))),
  };
}

export const EPS_ZERO: EpsExpr = { num: [], den: [RAT_ONE] };
export const EPS_SYMBOL: EpsExpr = { num: [RAT_ZERO, RAT_ONE], den: [RAT_ONE] };

export function epsFromRational(r: Rational): EpsExpr {
  if (ratIsZero(r)) return EPS_ZERO;
  return {
    num: [{ num: r.num, den: 1n }],
    den: [{ num: r.den, den: 1n }],
  };
}

export function epsIsZero(e: EpsExpr): boolean {
  return e.num.length === 0;
}

export function epsIsConstant(e: EpsExpr): boolean {
  return e.num.length <= 1 && e.den.length === 1;
}

export function epsToRational(e: EpsExpr): Rational | null {
  if (!epsIsConstant(e)) return null;
  if (e.num.length === 0) return RAT_ZERO;
  return rat(e.num[0].num, e.den[0].num);
}

export function epsAdd(a: EpsExpr, b: EpsExpr): EpsExpr {
  if (epsIsZero(a)) return b;
  if (epsIsZero(b)) return a;
  const num = qPolyAdd(qPolyMul(a.num, b.den), qPolyMul(b.num, a.den));
  const den = qPolyMul(a.den, b.den);
  return normalizeEpsFraction(num, den);
}

export function epsSub(a: EpsExpr, b: EpsExpr): EpsExpr {
  if (epsIsZero(b)) return a;
  const num = qPolySub(qPolyMul(a.num, b.den), qPolyMul(b.num, a.den));
  const den = qPolyMul(a.den, b.den);
  return normalizeEpsFraction(num, den);
}

export function epsMul(a: EpsExpr, b: EpsExpr): EpsExpr {
  if (epsIsZero(a) || epsIsZero(b)) return EPS_ZERO;
  return normalizeEpsFraction(qPolyMul(a.num, b.num), qPolyMul(a.den, b.den));
}

export function epsDiv(a: EpsExpr, b: EpsExpr): EpsExpr {
  if (epsIsZero(b)) {
    throw new Error('Division by zero in EpsExpr');
  }
  if (epsIsZero(a)) return EPS_ZERO;
  return normalizeEpsFraction(qPolyMul(a.num, b.den), qPolyMul(a.den, b.num));
}

export interface EpsLimitResult {
  sign: -1 | 0 | 1;
  kind: 'zero' | 'finite' | 'zero_plus' | 'zero_minus' | 'pos_inf' | 'neg_inf';
  exactFinite: Rational | null;
  limitLatex: string;
  limitPlain: string;
  hasEpsilon: boolean;
}

/**
 * Computes exact limit as epsilon -> 0+ for any rational function R(ε).
 */
export function epsLimitZeroPlus(e: EpsExpr): EpsLimitResult {
  const hasEpsilon = !epsIsConstant(e);
  if (epsIsZero(e)) {
    return {
      sign: 0,
      kind: 'zero',
      exactFinite: RAT_ZERO,
      limitLatex: '0',
      limitPlain: '0',
      hasEpsilon: false,
    };
  }

  let a = 0;
  while (a < e.num.length && ratIsZero(e.num[a])) a++;
  let b = 0;
  while (b < e.den.length && ratIsZero(e.den[b])) b++;

  const ratio = ratDiv(e.num[a], e.den[b]);
  const sign = ratSign(ratio);

  if (a === b) {
    return {
      sign,
      kind: 'finite',
      exactFinite: ratio,
      limitLatex: ratToLatex(ratio),
      limitPlain: formatDecimal(ratToNumber(ratio), 4),
      hasEpsilon,
    };
  }
  if (a > b) {
    return {
      sign,
      kind: sign > 0 ? 'zero_plus' : 'zero_minus',
      exactFinite: RAT_ZERO,
      limitLatex: sign > 0 ? '0^+' : '0^-',
      limitPlain: sign > 0 ? '0⁺' : '0⁻',
      hasEpsilon,
    };
  }
  // a < b -> diverges to +inf or -inf
  return {
    sign,
    kind: sign > 0 ? 'pos_inf' : 'neg_inf',
    exactFinite: null,
    limitLatex: sign > 0 ? '+\\infty' : '-\\infty',
    limitPlain: sign > 0 ? '+∞' : '-∞',
    hasEpsilon,
  };
}

/**
 * Formats an integer-coefficient polynomial in ε (descending powers of ε) to clean LaTeX.
 */
function epsPolyToLatex(p: QPoly): string {
  if (p.length === 0) return '0';
  const terms: string[] = [];
  for (let power = p.length - 1; power >= 0; power--) {
    const c = p[power];
    if (ratIsZero(c)) continue;
    const isNeg = c.num < 0n;
    const absN = absBigInt(c.num);
    const isFirst = terms.length === 0;
    const signStr = isNeg ? (isFirst ? '-' : ' - ') : isFirst ? '' : ' + ';

    if (power === 0) {
      terms.push(`${signStr}${absN.toString()}`);
    } else {
      const epsPow = power === 1 ? '\\epsilon' : `\\epsilon^{${power}}`;
      const coeffStr = absN === 1n ? '' : absN.toString();
      terms.push(`${signStr}${coeffStr}${epsPow}`);
    }
  }
  return terms.join('') || '0';
}

export function epsToLatex(e: EpsExpr): string {
  if (epsIsZero(e)) return '0';
  const asRat = epsToRational(e);
  if (asRat !== null) {
    return ratToLatex(asRat);
  }
  // Check if denominator is constant 1
  if (e.den.length === 1 && e.den[0].num === 1n) {
    return epsPolyToLatex(e.num);
  }
  return `\\frac{${epsPolyToLatex(e.num)}}{${epsPolyToLatex(e.den)}}`;
}

/**
 * Evaluates numeric approximation: exact decimal if constant, or limit/asymptotic notation if symbolic.
 */
export function epsToDecimalLatex(e: EpsExpr): string {
  const asRat = epsToRational(e);
  if (asRat !== null) {
    return formatDecimal(ratToNumber(asRat), 4);
  }
  const lim = epsLimitZeroPlus(e);
  if (lim.kind === 'finite' && lim.exactFinite) {
    return `${formatDecimal(ratToNumber(lim.exactFinite), 4)}\\;(\\epsilon\\to 0^+)`;
  }
  if (lim.kind === 'zero_plus') return '0^+\\;(\\epsilon)';
  if (lim.kind === 'zero_minus') return '0^-\\;(-\\epsilon)';
  if (lim.kind === 'pos_inf') return '+\\infty\\;(\\epsilon\\to 0^+)';
  if (lim.kind === 'neg_inf') return '-\\infty\\;(\\epsilon\\to 0^+)';
  return '0';
}
