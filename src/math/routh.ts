import {
  Rational,
  RAT_ZERO,
  rat,
  ratMul,
  ratNeg,
  ratIsZero,
  ratSign,
  ratToLatex,
  ratToNumber,
  formatDecimal,
} from './rational';
import {
  EpsExpr,
  EPS_ZERO,
  EPS_SYMBOL,
  epsFromRational,
  epsIsZero,
  epsToRational,
  epsMul,
  epsSub,
  epsDiv,
  epsLimitZeroPlus,
  epsToLatex,
  epsToDecimalLatex,
  EpsLimitResult,
  QPoly,
  qPolyDerivative,
  qPolyGcd,
  qPolyDegree,
} from './symbolic';
import {
  addDescendingPolys,
  trimLeadingZeros,
  formatPolyLatex,
} from './parser';
import {
  ComputedRoot,
  findPolynomialRoots,
  classifyAuxiliaryRoots,
  RootSymmetrySummary,
} from './roots';

export type SystemMode = 'closed-loop' | 'unity-feedback';

export type CellSource =
  | 'initial'
  | 'determinant'
  | 'epsilon-pivot'
  | 'aux-derivative';

export interface CellCoord {
  row: number;
  col: number;
}

export interface CellFormulaInfo {
  kind: CellSource;
  parents: CellCoord[];
  /** Exact symbolic / rational LaTeX derivation shown in the formula bar */
  exactLatex: string;
  /** Decimal approximation LaTeX derivation */
  decimalLatex: string;
  /** Short plain-English explanation */
  summary: string;
}

export interface RouthCell {
  row: number;
  col: number;
  power: number;
  expr: EpsExpr;
  exactLatex: string;
  decimalLatex: string;
  source: CellSource;
  formula: CellFormulaInfo;
}

export type RowSpecialCase = 'none' | 'zero-pivot' | 'vanishing-row';

export interface RouthRow {
  rowIndex: number;
  power: number; // s^power
  cells: RouthCell[];
  firstColLimit: EpsLimitResult;
  sign: -1 | 0 | 1;
  signChangeFromPrev: boolean;
  specialCase: RowSpecialCase;
  auxIndex?: number; // index into analysis.auxiliaryPolynomials if vanishing-row
}

export interface AuxiliaryPolynomialInfo {
  index: number; // 1-based label: A_1(s), A_2(s), ...
  sourceRowIndex: number;
  sourcePower: number; // degree of A(s)
  replacedRowIndex: number;
  replacedPower: number; // degree of A'(s)
  polyCoeffsDesc: Rational[]; // full descending dense coeffs of A(s)
  derivCoeffsDesc: Rational[]; // full descending dense coeffs of A'(s)
  polyLatex: string;
  derivLatex: string;
  roots: ComputedRoot[];
  symmetry: RootSymmetrySummary;
  hasRepeatedRoots: boolean; // gcd(A, A') degree > 0
  hasRepeatedJwRoots: boolean;
  subtableRhpCount: number; // sign changes from sourceRow down to s^0
  subtableJwCount: number; // sourcePower - 2 * subtableRhpCount
}

export interface NecessaryConditions {
  allPositive: boolean;
  noMissingPowers: boolean;
  missingPowers: number[];
  negativePowers: number[];
  passed: boolean;
}

export type StabilityVerdictKind = 'stable' | 'marginal' | 'unstable';

export interface StabilityVerdict {
  kind: StabilityVerdictKind;
  title: string;
  subtitle: string;
  detail: string;
  order: number;
  rhpPoles: number;
  lhpPoles: number;
  jwPoles: number;
  signChanges: number;
  hasZeroPivot: boolean;
  hasVanishingRow: boolean;
  hasRepeatedJwPoles: boolean;
  numericVerification: {
    rhp: number;
    lhp: number;
    jw: number;
    matchesRouth: boolean;
  };
}

export interface RouthAnalysis {
  mode: SystemMode;
  numCoeffs: Rational[];
  denCoeffs: Rational[];
  rawCharPoly: Rational[];
  normCharPoly: Rational[];
  strippedLeadingZeros: number;
  polarityNormalized: boolean;
  order: number;
  numCols: number;
  transferFunctionLatex: string;
  rawCharPolyLatex: string;
  normCharPolyLatex: string;
  necessaryConditions: NecessaryConditions;
  rows: RouthRow[];
  auxiliaryPolynomials: AuxiliaryPolynomialInfo[];
  verdict: StabilityVerdict;
  poles: ComputedRoot[];
  zeros: ComputedRoot[];
}

function getExpr(rows: EpsExpr[][], r: number, c: number): EpsExpr {
  const row = rows[r];
  if (!row || c < 0 || c >= row.length) return EPS_ZERO;
  return row[c];
}

function buildDenseAuxPoly(rowExprs: EpsExpr[], startPower: number): Rational[] {
  const dense: Rational[] = Array(startPower + 1).fill(RAT_ZERO);
  for (let c = 0; c < rowExprs.length; c++) {
    const power = startPower - 2 * c;
    if (power < 0) break;
    const asRat = epsToRational(rowExprs[c]);
    if (asRat !== null) {
      dense[startPower - power] = asRat;
    } else {
      const lim = epsLimitZeroPlus(rowExprs[c]);
      dense[startPower - power] = lim.exactFinite ?? RAT_ZERO;
    }
  }
  return dense;
}

export function evaluateRouthHurwitz(
  rawNum: Rational[],
  rawDen: Rational[],
  mode: SystemMode
): RouthAnalysis {
  // Trim leading zeros on numerator & denominator individually for clean display
  const { trimmed: numCoeffs } = trimLeadingZeros(rawNum);
  const { trimmed: denCoeffs } = trimLeadingZeros(rawDen);

  // Characteristic polynomial P(s)
  const combinedRaw =
    mode === 'closed-loop' ? denCoeffs.slice() : addDescendingPolys(denCoeffs, numCoeffs);

  const { trimmed: rawCharPoly, strippedCount: strippedLeadingZeros } =
    trimLeadingZeros(combinedRaw);

  const order = rawCharPoly.length - 1;

  // Polarity normalization: if leading coeff a_0 < 0, multiply P(s) by -1
  const polarityNormalized = ratSign(rawCharPoly[0]) < 0;
  const normCharPoly = polarityNormalized
    ? rawCharPoly.map(ratNeg)
    : rawCharPoly.slice();

  // Necessary conditions pre-check on normalized P(s)
  const missingPowers: number[] = [];
  const negativePowers: number[] = [];
  for (let i = 0; i < normCharPoly.length; i++) {
    const power = order - i;
    const sgn = ratSign(normCharPoly[i]);
    if (sgn === 0) missingPowers.push(power);
    if (sgn < 0) negativePowers.push(power);
  }
  const allPositive = missingPowers.length === 0 && negativePowers.length === 0;
  const noMissingPowers = missingPowers.length === 0;
  const necessaryConditions: NecessaryConditions = {
    allPositive,
    noMissingPowers,
    missingPowers,
    negativePowers,
    passed: allPositive && noMissingPowers,
  };

  // Number of columns needed in Routh table
  const numCols = Math.max(1, Math.ceil((order + 1) / 2));

  // Build Routh rows iteratively from s^n down to s^0
  const rowExprs: EpsExpr[][] = [];
  const builtRows: RouthRow[] = [];
  const auxiliaryPolynomials: AuxiliaryPolynomialInfo[] = [];

  // Helper to construct row 0 (s^n) and row 1 (s^{n-1})
  const makeInitialRow = (rowIndex: number): RouthRow => {
    const power = order - rowIndex;
    const exprs: EpsExpr[] = [];
    const cells: RouthCell[] = [];
    for (let c = 0; c < numCols; c++) {
      const coeffIdx = rowIndex + 2 * c;
      const val = coeffIdx < normCharPoly.length ? normCharPoly[coeffIdx] : RAT_ZERO;
      const expr = epsFromRational(val);
      exprs.push(expr);
      const valLatex = ratToLatex(val);
      const decLatex = formatDecimal(ratToNumber(val), 4);
      const isPadding = coeffIdx >= normCharPoly.length;
      cells.push({
        row: rowIndex,
        col: c,
        power,
        expr,
        exactLatex: valLatex,
        decimalLatex: decLatex,
        source: 'initial',
        formula: {
          kind: 'initial',
          parents: [],
          exactLatex: isPadding
            ? `r_{${rowIndex},${c}} = 0\\;\\text{(zero-padded)}`
            : `r_{${rowIndex},${c}} = a_{${coeffIdx}} = ${valLatex}`,
          decimalLatex: isPadding
            ? `r_{${rowIndex},${c}} = 0\\;\\text{(zero-padded)}`
            : `r_{${rowIndex},${c}} = a_{${coeffIdx}} = ${decLatex}`,
          summary: isPadding
            ? `Implicit trailing zero for row s^${power}.`
            : `Coefficient of s^${order - coeffIdx} extracted directly from P(s).`,
        },
      });
    }
    rowExprs.push(exprs);
    const lim = epsLimitZeroPlus(exprs[0]);
    return {
      rowIndex,
      power,
      cells,
      firstColLimit: lim,
      sign: lim.sign,
      signChangeFromPrev: false,
      specialCase: 'none',
    };
  };

  // Row 0: s^n
  builtRows.push(makeInitialRow(0));

  // Row 1: s^{n-1} (if order >= 1)
  if (order >= 1) {
    const r1 = makeInitialRow(1);

    // Check if Row 1 itself is a vanishing row (e.g., purely even polynomial like s^4 + 2s^2 + 1)
    const r1AllZero = rowExprs[1].every(epsIsZero);
    const r1ZeroPivot = !r1AllZero && epsIsZero(rowExprs[1][0]);

    if (r1AllZero) {
      const auxInfo = handleVanishingRow(
        1,
        order - 1,
        rowExprs[0],
        order,
        numCols,
        auxiliaryPolynomials.length + 1
      );
      rowExprs[1] = auxInfo.newExprs;
      r1.cells = auxInfo.newCells;
      r1.specialCase = 'vanishing-row';
      r1.auxIndex = auxInfo.auxRecord.index;
      r1.firstColLimit = epsLimitZeroPlus(rowExprs[1][0]);
      r1.sign = r1.firstColLimit.sign;
      auxiliaryPolynomials.push(auxInfo.auxRecord);
    } else if (r1ZeroPivot) {
      rowExprs[1][0] = EPS_SYMBOL;
      r1.specialCase = 'zero-pivot';
      r1.cells[0] = {
        row: 1,
        col: 0,
        power: order - 1,
        expr: EPS_SYMBOL,
        exactLatex: '\\epsilon',
        decimalLatex: '0^+\\;(\\epsilon)',
        source: 'epsilon-pivot',
        formula: {
          kind: 'epsilon-pivot',
          parents: [],
          exactLatex: `a_1 = 0 \\implies r_{1,0} \\leftarrow \\epsilon\\;(\\epsilon \\to 0^+)`,
          decimalLatex: `a_1 = 0 \\implies r_{1,0} \\leftarrow \\epsilon\\;(\\epsilon \\to 0^+)`,
          summary: `Special Case A (Zero Pivot): leading entry of row s^${order - 1} is 0 with non-zero siblings; substituted with positive infinitesimal ε.`,
        },
      };
      r1.firstColLimit = epsLimitZeroPlus(EPS_SYMBOL);
      r1.sign = r1.firstColLimit.sign;
    }

    builtRows.push(r1);
  }

  // Subsequent rows r = 2 .. order (s^{n-2} down to s^0)
  for (let r = 2; r <= order; r++) {
    const power = order - r;
    const pivot = rowExprs[r - 1][0];
    const abovePivot = rowExprs[r - 2][0];

    const computedExprs: EpsExpr[] = [];
    const computedCells: RouthCell[] = [];

    for (let c = 0; c < numCols; c++) {
      const a = abovePivot; // r_{r-2, 0}
      const b = getExpr(rowExprs, r - 2, c + 1); // r_{r-2, c+1}
      const d = pivot; // r_{r-1, 0}
      const e = getExpr(rowExprs, r - 1, c + 1); // r_{r-1, c+1}

      // val = (d * b - a * e) / d
      const numExpr = epsSub(epsMul(d, b), epsMul(a, e));
      const valExpr = epsDiv(numExpr, d);
      computedExprs.push(valExpr);

      const parents: CellCoord[] = [
        { row: r - 2, col: 0 },
        { row: r - 1, col: 0 },
      ];
      if (c + 1 < numCols) {
        parents.push({ row: r - 2, col: c + 1 });
        parents.push({ row: r - 1, col: c + 1 });
      }

      const aL = epsToLatex(a);
      const bL = epsToLatex(b);
      const dL = epsToLatex(d);
      const eL = epsToLatex(e);
      const resL = epsToLatex(valExpr);

      const aD = epsToDecimalLatex(a);
      const bD = epsToDecimalLatex(b);
      const dD = epsToDecimalLatex(d);
      const eD = epsToDecimalLatex(e);
      const resD = epsToDecimalLatex(valExpr);

      computedCells.push({
        row: r,
        col: c,
        power,
        expr: valExpr,
        exactLatex: resL,
        decimalLatex: resD,
        source: 'determinant',
        formula: {
          kind: 'determinant',
          parents,
          exactLatex: `\\frac{(${dL})(${bL}) - (${aL})(${eL})}{${dL}} = ${resL}`,
          decimalLatex: `\\frac{(${dD})(${bD}) - (${aD})(${eD})}{${dD}} = ${resD}`,
          summary: `Cross-multiplied determinant from rows s^${power + 2} and s^${power + 1} divided by pivot in row s^${power + 1}.`,
        },
      });
    }

    const isAllZero = computedExprs.every(epsIsZero);
    const isZeroPivot = !isAllZero && epsIsZero(computedExprs[0]);

    if (isAllZero) {
      // Special Case B: Vanishing Row -> Auxiliary Polynomial A(s) from row r-1
      const auxInfo = handleVanishingRow(
        r,
        power,
        rowExprs[r - 1],
        power + 1,
        numCols,
        auxiliaryPolynomials.length + 1
      );
      rowExprs.push(auxInfo.newExprs);
      const lim = epsLimitZeroPlus(auxInfo.newExprs[0]);
      auxiliaryPolynomials.push(auxInfo.auxRecord);

      builtRows.push({
        rowIndex: r,
        power,
        cells: auxInfo.newCells,
        firstColLimit: lim,
        sign: lim.sign,
        signChangeFromPrev: false,
        specialCase: 'vanishing-row',
        auxIndex: auxInfo.auxRecord.index,
      });
    } else if (isZeroPivot) {
      // Special Case A: Zero Pivot -> replace leading 0 with symbolic epsilon
      const origFormula = computedCells[0].formula;
      computedExprs[0] = EPS_SYMBOL;
      computedCells[0] = {
        row: r,
        col: 0,
        power,
        expr: EPS_SYMBOL,
        exactLatex: '\\epsilon',
        decimalLatex: '0^+\\;(\\epsilon)',
        source: 'epsilon-pivot',
        formula: {
          kind: 'epsilon-pivot',
          parents: origFormula.parents,
          exactLatex: `${origFormula.exactLatex} \\implies r_{${r},0} \\leftarrow \\epsilon\\;(\\epsilon \\to 0^+)`,
          decimalLatex: `${origFormula.decimalLatex} \\implies r_{${r},0} \\leftarrow \\epsilon\\;(\\epsilon \\to 0^+)`,
          summary: `Special Case A (Zero Pivot): determinant produced 0 with non-zero entries in row s^${power}; substituted leading 0 with ε → 0⁺.`,
        },
      };
      rowExprs.push(computedExprs);
      const lim = epsLimitZeroPlus(EPS_SYMBOL);
      builtRows.push({
        rowIndex: r,
        power,
        cells: computedCells,
        firstColLimit: lim,
        sign: lim.sign,
        signChangeFromPrev: false,
        specialCase: 'zero-pivot',
      });
    } else {
      rowExprs.push(computedExprs);
      const lim = epsLimitZeroPlus(computedExprs[0]);
      builtRows.push({
        rowIndex: r,
        power,
        cells: computedCells,
        firstColLimit: lim,
        sign: lim.sign,
        signChangeFromPrev: false,
        specialCase: 'none',
      });
    }
  }

  // Count sign changes in the first column
  let signChanges = 0;
  let lastNonZeroSign: -1 | 0 | 1 = 0;
  for (let i = 0; i < builtRows.length; i++) {
    const s = builtRows[i].sign;
    if (s !== 0) {
      if (lastNonZeroSign !== 0 && s !== lastNonZeroSign) {
        builtRows[i].signChangeFromPrev = true;
        signChanges++;
      }
      lastNonZeroSign = s;
    }
  }

  // Populate sub-table RHP and jω counts for each Auxiliary Polynomial
  for (const aux of auxiliaryPolynomials) {
    let subChanges = 0;
    let prevSign: -1 | 0 | 1 = 0;
    for (let i = aux.sourceRowIndex; i < builtRows.length; i++) {
      const s = builtRows[i].sign;
      if (s !== 0) {
        if (prevSign !== 0 && s !== prevSign) {
          subChanges++;
        }
        prevSign = s;
      }
    }
    aux.subtableRhpCount = subChanges;
    aux.subtableJwCount = Math.max(0, aux.sourcePower - 2 * subChanges);
  }

  // Numerical root-finding for poles of P(s) and zeros of N(s)
  const poles = order > 0 ? findPolynomialRoots(normCharPoly) : [];
  const zeros = numCoeffs.length > 1 ? findPolynomialRoots(numCoeffs) : [];

  // Count numerical pole regions (weighted by exact algebraic multiplicity)
  let numRhp = 0;
  let numLhp = 0;
  let numJw = 0;
  let hasRepeatedJwFromPoles = false;
  for (const p of poles) {
    if (p.region === 'RHP') numRhp += p.multiplicity;
    else if (p.region === 'LHP') numLhp += p.multiplicity;
    else {
      numJw += p.multiplicity;
      if (p.multiplicity > 1) hasRepeatedJwFromPoles = true;
    }
  }

  // Exact Routh-Hurwitz pole distribution:
  // Total RHP poles = first-column sign changes.
  // If any vanishing row occurred, the highest-degree auxiliary polynomial A_1(s)
  // encapsulates ALL symmetric roots (including all jω-axis roots!).
  const rhpPoles = signChanges;
  const jwPoles =
    auxiliaryPolynomials.length > 0
      ? auxiliaryPolynomials[0].subtableJwCount
      : 0;
  const lhpPoles = Math.max(0, order - rhpPoles - jwPoles);

  const hasZeroPivot = builtRows.some((r) => r.specialCase === 'zero-pivot');
  const hasVanishingRow = auxiliaryPolynomials.length > 0;
  const hasRepeatedJwPoles =
    auxiliaryPolynomials.some((a) => a.hasRepeatedJwRoots) || hasRepeatedJwFromPoles;

  // Stability classification
  let kind: StabilityVerdictKind;
  let title: string;
  let subtitle: string;
  let detail: string;

  if (rhpPoles > 0 || hasRepeatedJwPoles) {
    kind = 'unstable';
    if (rhpPoles > 0 && hasRepeatedJwPoles) {
      title = 'Unstable System';
      subtitle = `${rhpPoles} RHP pole${rhpPoles === 1 ? '' : 's'} and repeated jω-axis poles`;
      detail = `The first column exhibits ${signChanges} sign change${signChanges === 1 ? '' : 's'} (indicating ${rhpPoles} pole${rhpPoles === 1 ? '' : 's'} with Re(s) > 0), and the auxiliary polynomial yields repeated imaginary-axis roots causing unbounded polynomial growth.`;
    } else if (rhpPoles > 0) {
      title = 'Unstable System';
      subtitle = `${rhpPoles} pole${rhpPoles === 1 ? '' : 's'} in the open Right-Half Plane (Re(s) > 0)`;
      detail = `The Routh first column exhibits ${signChanges} sign change${signChanges === 1 ? '' : 's'}, proving exactly ${rhpPoles} unstable pole${rhpPoles === 1 ? '' : 's'} in the RHP and ${lhpPoles} in the LHP${jwPoles > 0 ? ` (plus ${jwPoles} on the jω-axis)` : ''}.`;
    } else {
      title = 'Unstable System (Repeated jω Poles)';
      subtitle = `0 RHP poles, but repeated poles on the imaginary axis`;
      detail = `Although the first column has 0 sign changes, consecutive vanishing rows / gcd(A(s), A'(s)) reveal repeated jω-axis poles (multiplicity ≥ 2). Repeated boundary poles produce t·sin(ωt) growth, rendering the system BIBO unstable.`;
    }
  } else if (jwPoles > 0) {
    kind = 'marginal';
    title = 'Marginally Stable';
    subtitle = `0 RHP poles · ${jwPoles} simple pole${jwPoles === 1 ? '' : 's'} on the jω-axis`;
    detail = `The Routh first column has 0 sign changes with a single vanishing-row auxiliary polynomial A(s) whose jω-axis roots are strictly simple (non-repeated). Impulse response oscillates with bounded amplitude without decaying to zero.`;
  } else {
    kind = 'stable';
    title = 'Asymptotically / BIBO Stable';
    subtitle = `All ${order} pole${order === 1 ? '' : 's'} strictly in the open Left-Half Plane (Re(s) < 0)`;
    detail = `The Routh first column has 0 sign changes and no vanishing rows, proving every characteristic root lies strictly in the open LHP. All natural transients decay exponentially to zero.`;
  }

  const verdict: StabilityVerdict = {
    kind,
    title,
    subtitle,
    detail,
    order,
    rhpPoles,
    lhpPoles,
    jwPoles,
    signChanges,
    hasZeroPivot,
    hasVanishingRow,
    hasRepeatedJwPoles,
    numericVerification: {
      rhp: numRhp,
      lhp: numLhp,
      jw: numJw,
      matchesRouth: numRhp === rhpPoles && numJw === jwPoles && numLhp === lhpPoles,
    },
  };

  const numLatex = formatPolyLatex(numCoeffs);
  const denLatex = formatPolyLatex(denCoeffs);
  const tfSymbol = mode === 'closed-loop' ? 'T(s)' : 'G(s)';
  const transferFunctionLatex = `${tfSymbol} = \\frac{${numLatex}}{${denLatex}}`;
  const rawCharPolyLatex = `${formatPolyLatex(rawCharPoly)} = 0`;
  const normCharPolyLatex = `${formatPolyLatex(normCharPoly)} = 0`;

  return {
    mode,
    numCoeffs,
    denCoeffs,
    rawCharPoly,
    normCharPoly,
    strippedLeadingZeros,
    polarityNormalized,
    order,
    numCols,
    transferFunctionLatex,
    rawCharPolyLatex,
    normCharPolyLatex,
    necessaryConditions,
    rows: builtRows,
    auxiliaryPolynomials,
    verdict,
    poles,
    zeros,
  };
}

function handleVanishingRow(
  rowIndex: number,
  rowPower: number,
  aboveExprs: EpsExpr[],
  abovePower: number,
  numCols: number,
  auxNumber: number
): {
  newExprs: EpsExpr[];
  newCells: RouthCell[];
  auxRecord: AuxiliaryPolynomialInfo;
} {
  const denseAuxDesc = buildDenseAuxPoly(aboveExprs, abovePower);
  // Differentiate A(s)
  const derivDenseDesc: Rational[] = [];
  for (let i = 0; i < denseAuxDesc.length - 1; i++) {
    const p = abovePower - i;
    derivDenseDesc.push(ratMul(denseAuxDesc[i], rat(p)));
  }

  // Extract replacement row entries for s^{rowPower} (powers: rowPower, rowPower-2, ...)
  const newExprs: EpsExpr[] = [];
  const newCells: RouthCell[] = [];
  const polyLatex = formatPolyLatex(denseAuxDesc);
  const derivLatex = formatPolyLatex(derivDenseDesc);

  for (let c = 0; c < numCols; c++) {
    const srcPower = abovePower - 2 * c;
    const origRat =
      srcPower >= 0 && abovePower - srcPower < denseAuxDesc.length
        ? denseAuxDesc[abovePower - srcPower]
        : RAT_ZERO;

    const derivRat =
      srcPower > 0 ? ratMul(origRat, rat(srcPower)) : RAT_ZERO;
    const expr = epsFromRational(derivRat);
    newExprs.push(expr);

    const exactL = ratToLatex(derivRat);
    const decL = formatDecimal(ratToNumber(derivRat), 4);
    const origL = ratToLatex(origRat);

    const hasSource = srcPower > 0 && !ratIsZero(origRat);
    const termDerivLatex = hasSource
      ? `\\frac{d}{ds}\\!\\left(${origL}\\,s^{${srcPower}}\\right) = ${exactL}${srcPower - 1 === 0 ? '' : srcPower - 1 === 1 ? 's' : `s^{${srcPower - 1}}`}`
      : `\\frac{dA_{${auxNumber}}}{ds}\\text{ coeff} = 0`;

    newCells.push({
      row: rowIndex,
      col: c,
      power: rowPower,
      expr,
      exactLatex: exactL,
      decimalLatex: decL,
      source: 'aux-derivative',
      formula: {
        kind: 'aux-derivative',
        parents: hasSource ? [{ row: rowIndex - 1, col: c }] : [],
        exactLatex: `${termDerivLatex} \\quad\\text{from } A_{${auxNumber}}(s) = ${polyLatex}`,
        decimalLatex: `${termDerivLatex} \\quad\\text{from } A_{${auxNumber}}(s) = ${polyLatex}`,
        summary: `Special Case B (Vanishing Row): entire s^${rowPower} row vanished; replaced with derivative dA_${auxNumber}(s)/ds from row s^${abovePower}.`,
      },
    });
  }

  // Exact square-free check via gcd(A, A') over Q
  const ascAux: QPoly = denseAuxDesc.slice().reverse();
  const ascDeriv = qPolyDerivative(ascAux);
  const gcdPoly = qPolyGcd(ascAux, ascDeriv);
  const hasRepeatedRoots = qPolyDegree(gcdPoly) > 0;

  // Compute roots of A(s) = 0 with exact multiplicities
  const auxRoots = findPolynomialRoots(denseAuxDesc);
  const symmetry = classifyAuxiliaryRoots(auxRoots);

  const auxRecord: AuxiliaryPolynomialInfo = {
    index: auxNumber,
    sourceRowIndex: rowIndex - 1,
    sourcePower: abovePower,
    replacedRowIndex: rowIndex,
    replacedPower: rowPower,
    polyCoeffsDesc: denseAuxDesc,
    derivCoeffsDesc: derivDenseDesc,
    polyLatex,
    derivLatex,
    roots: auxRoots,
    symmetry,
    hasRepeatedRoots,
    hasRepeatedJwRoots: symmetry.hasRepeatedJw,
    subtableRhpCount: 0,
    subtableJwCount: 0,
  };

  return { newExprs, newCells, auxRecord };
}
