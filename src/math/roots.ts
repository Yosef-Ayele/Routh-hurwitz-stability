import { Rational, ratToNumber } from './rational';
import { QPoly, qPolySquareFreeFactors } from './symbolic';

export interface Complex {
  re: number;
  im: number;
}

export type PlaneRegion = 'LHP' | 'RHP' | 'JW';

export interface ComputedRoot {
  re: number;
  im: number;
  multiplicity: number;
  region: PlaneRegion;
}

function cAdd(a: Complex, b: Complex): Complex {
  return { re: a.re + b.re, im: a.im + b.im };
}

function cSub(a: Complex, b: Complex): Complex {
  return { re: a.re - b.re, im: a.im - b.im };
}

function cMul(a: Complex, b: Complex): Complex {
  return { re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re };
}

function cDiv(a: Complex, b: Complex): Complex {
  const denom = b.re * b.re + b.im * b.im;
  if (denom === 0) return { re: 0, im: 0 };
  return {
    re: (a.re * b.re + a.im * b.im) / denom,
    im: (a.im * b.re - a.re * b.im) / denom,
  };
}

function cAbs(a: Complex): number {
  return Math.hypot(a.re, a.im);
}

/**
 * Evaluates polynomial P(z) and P'(z) given ascending-power real coefficients.
 */
function evalPolyAndDeriv(ascCoeffs: number[], z: Complex): { val: Complex; deriv: Complex } {
  const n = ascCoeffs.length - 1;
  let val: Complex = { re: ascCoeffs[n], im: 0 };
  let deriv: Complex = { re: 0, im: 0 };
  for (let i = n - 1; i >= 0; i--) {
    deriv = cAdd(cMul(deriv, z), val);
    val = cAdd(cMul(val, z), { re: ascCoeffs[i], im: 0 });
  }
  return { val, deriv };
}

/**
 * Aberth-Ehrlich simultaneous root-finder for a square-free real polynomial (ascending powers).
 */
function aberthEhrlichSquareFree(ascCoeffs: number[]): Complex[] {
  const n = ascCoeffs.length - 1;
  if (n <= 0) return [];

  // Normalize to monic
  const lc = ascCoeffs[n];
  const a = ascCoeffs.map((c) => c / lc);

  // Degree 1 exact
  if (n === 1) {
    return [{ re: -a[0], im: 0 }];
  }

  // Degree 2 exact quadratic formula
  if (n === 2) {
    const b = a[1];
    const c = a[0];
    const disc = b * b - 4 * c;
    if (disc >= 0) {
      const sq = Math.sqrt(disc);
      return [
        { re: (-b + sq) / 2, im: 0 },
        { re: (-b - sq) / 2, im: 0 },
      ];
    } else {
      const sq = Math.sqrt(-disc);
      return [
        { re: -b / 2, im: sq / 2 },
        { re: -b / 2, im: -sq / 2 },
      ];
    }
  }

  // Handle exact zero root if constant term is 0
  if (Math.abs(a[0]) === 0) {
    return [{ re: 0, im: 0 }, ...aberthEhrlichSquareFree(a.slice(1))];
  }

  // Cauchy bound for root radius & centroid shift (-a_{n-1}/n)
  let maxCoeff = 0;
  for (let i = 0; i < n; i++) {
    maxCoeff = Math.max(maxCoeff, Math.abs(a[i]));
  }
  const radius = 1 + maxCoeff;
  const center = -a[n - 1] / n;

  // Initialize on an asymmetric circle around centroid
  const roots: Complex[] = [];
  for (let k = 0; k < n; k++) {
    const angle = (2 * Math.PI * k) / n + 0.1234567;
    const r = radius * (0.65 + 0.25 * ((k % 3) / 2));
    roots.push({
      re: center + r * Math.cos(angle),
      im: r * Math.sin(angle),
    });
  }

  const MAX_ITER = 300;
  const TOL = 1e-13;

  for (let iter = 0; iter < MAX_ITER; iter++) {
    let maxStep = 0;
    for (let i = 0; i < n; i++) {
      const zi = roots[i];
      const { val, deriv } = evalPolyAndDeriv(a, zi);
      if (cAbs(val) < 1e-15) continue;

      const derivMag = cAbs(deriv);
      if (derivMag < 1e-18) continue;

      const newtonStep = cDiv(val, deriv);

      let sum = { re: 0, im: 0 };
      for (let j = 0; j < n; j++) {
        if (i === j) continue;
        const diff = cSub(zi, roots[j]);
        if (cAbs(diff) > 1e-18) {
          sum = cAdd(sum, cDiv({ re: 1, im: 0 }, diff));
        }
      }

      const denom = cSub({ re: 1, im: 0 }, cMul(newtonStep, sum));
      const offset = cAbs(denom) > 1e-18 ? cDiv(newtonStep, denom) : newtonStep;
      roots[i] = cSub(zi, offset);
      maxStep = Math.max(maxStep, cAbs(offset));
    }
    if (maxStep < TOL) break;
  }

  return roots;
}

/**
 * Computes all roots of a polynomial given in DESCENDING powers of s,
 * using exact rational square-free decomposition followed by Aberth-Ehrlich.
 */
export function findPolynomialRoots(descendingCoeffs: Rational[]): ComputedRoot[] {
  // Convert descending [a_0, ..., a_n] -> ascending [a_n, ..., a_0]
  const ascQPoly: QPoly = descendingCoeffs.slice().reverse();
  const factors = qPolySquareFreeFactors(ascQPoly);

  const allRoots: ComputedRoot[] = [];
  const SNAP_TOL = 1e-7;

  for (const { poly, multiplicity } of factors) {
    const numericAsc = poly.map(ratToNumber);
    const simpleRoots = aberthEhrlichSquareFree(numericAsc);

    for (const r of simpleRoots) {
      const re = Math.abs(r.re) < SNAP_TOL ? 0 : r.re;
      const im = Math.abs(r.im) < SNAP_TOL ? 0 : r.im;
      const region: PlaneRegion = re > SNAP_TOL ? 'RHP' : re < -SNAP_TOL ? 'LHP' : 'JW';

      allRoots.push({
        re,
        im,
        multiplicity,
        region,
      });
    }
  }

  // Sort deterministically: RHP first, then JW, then LHP; descending Re, then descending |Im|, positive Im first
  const regionRank: Record<PlaneRegion, number> = { RHP: 0, JW: 1, LHP: 2 };
  allRoots.sort((a, b) => {
    if (regionRank[a.region] !== regionRank[b.region]) {
      return regionRank[a.region] - regionRank[b.region];
    }
    if (Math.abs(a.re - b.re) > 1e-6) return b.re - a.re;
    if (Math.abs(Math.abs(a.im) - Math.abs(b.im)) > 1e-6) return Math.abs(b.im) - Math.abs(a.im);
    return b.im - a.im;
  });

  return allRoots;
}

export function formatComplexRoot(root: ComputedRoot, decimals = 4): string {
  const reStr = Math.abs(root.re) < 1e-7 ? '' : Number(root.re.toFixed(decimals)).toString();
  const imAbs = Math.abs(root.im);
  const imStr = imAbs < 1e-7 ? '' : Number(imAbs.toFixed(decimals)).toString();

  if (!reStr && !imStr) return '0';
  if (!imStr) return reStr;
  const jPart = imStr === '1' ? 'j' : `${imStr}j`;
  if (!reStr) return root.im < 0 ? `-${jPart}` : jPart;
  return `${reStr} ${root.im < 0 ? '-' : '+'} ${jPart}`;
}

export function formatComplexRootLatex(root: ComputedRoot, decimals = 4): string {
  const base = formatComplexRoot(root, decimals);
  if (root.multiplicity > 1) {
    return `${base}\\;(\\times ${root.multiplicity})`;
  }
  return base;
}

export interface RootSymmetrySummary {
  jwPairs: number;
  originMultiplicity: number;
  realOppositePairs: number;
  complexQuadruplets: number;
  hasRepeatedJw: boolean;
}

export function classifyAuxiliaryRoots(roots: ComputedRoot[]): RootSymmetrySummary {
  let jwNonOriginCount = 0;
  let originMultiplicity = 0;
  let realNonZeroCount = 0;
  let complexOffAxisCount = 0;
  let hasRepeatedJw = false;

  for (const r of roots) {
    if (r.region === 'JW') {
      if (r.multiplicity > 1) hasRepeatedJw = true;
      if (Math.abs(r.im) < 1e-7) {
        originMultiplicity += r.multiplicity;
      } else {
        jwNonOriginCount += r.multiplicity;
      }
    } else {
      if (Math.abs(r.im) < 1e-7) {
        realNonZeroCount += r.multiplicity;
      } else {
        complexOffAxisCount += r.multiplicity;
      }
    }
  }

  return {
    jwPairs: Math.round(jwNonOriginCount / 2),
    originMultiplicity,
    realOppositePairs: Math.round(realNonZeroCount / 2),
    complexQuadruplets: Math.round(complexOffAxisCount / 4),
    hasRepeatedJw: hasRepeatedJw || originMultiplicity > 1,
  };
}
