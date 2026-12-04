import {
  Rational,
  RAT_ZERO,
  RAT_ONE,
  RAT_NEG_ONE,
  ratFromString,
  ratAdd,
  ratIsZero,
  ratAbs,
  ratToLatex,
  ratToNumber,
  formatDecimal,
} from './rational';

export interface ParsedPolynomial {
  ok: true;
  coeffs: Rational[]; // descending powers of s: [a_0, a_1, ..., a_n]
  detectedFormat: 'array' | 'polynomial';
  degree: number;
}

export interface ParseError {
  ok: false;
  error: string;
}

export type ParseResult = ParsedPolynomial | ParseError;

const MAX_SUPPORTED_ORDER = 10;

/**
 * Parses either:
 * 1) Comma/space-separated coefficient array in descending powers of s: "1, 5, 20, 40, 50"
 * 2) Polynomial expression string in s: "s^4 + 5s^3 + 20s^2 + 40s + 50", "-s^3 - 4s^2 - 6s - 6"
 */
export function parsePolynomialInput(raw: string, allowZeroOnly = false): ParseResult {
  const input = raw.trim();
  if (!input) {
    return { ok: false, error: 'Input cannot be empty.' };
  }

  // Detect polynomial string mode if 's' or 'S' is present
  if (/[sS]/.test(input)) {
    return parseSymbolicPolynomial(input, allowZeroOnly);
  }

  // Otherwise parse as comma/space-separated coefficient array
  return parseCoefficientArray(input, allowZeroOnly);
}

function parseCoefficientArray(input: string, allowZeroOnly: boolean): ParseResult {
  // Split on commas, semicolons, or whitespace (preserve negative signs attached to numbers)
  const cleaned = input.replace(/[[\]()]/g, '').trim();
  const tokens = cleaned
    .split(/[\s,;]+/)
    .map((t) => t.trim())
    .filter(Boolean);

  if (tokens.length === 0) {
    return { ok: false, error: 'Enter at least one numeric coefficient.' };
  }

  const coeffs: Rational[] = [];
  for (const tok of tokens) {
    const parsed = ratFromString(tok);
    if (!parsed) {
      return {
        ok: false,
        error: `Invalid coefficient "${tok}". Use numbers, decimals, fractions (e.g. 3/2), or polynomial notation in s.`,
      };
    }
    coeffs.push(parsed);
  }

  // Check degree after leading zero check (note: we preserve raw coefficients for trimming downstream,
  // but check effective order against limit)
  let firstNonZero = 0;
  while (firstNonZero < coeffs.length && ratIsZero(coeffs[firstNonZero])) {
    firstNonZero++;
  }

  if (firstNonZero === coeffs.length) {
    if (allowZeroOnly) {
      return { ok: true, coeffs: [RAT_ZERO], detectedFormat: 'array', degree: 0 };
    }
    return { ok: false, error: 'Polynomial cannot be identically zero.' };
  }

  const effectiveDegree = coeffs.length - 1 - firstNonZero;
  if (effectiveDegree > MAX_SUPPORTED_ORDER) {
    return {
      ok: false,
      error: `Maximum supported system order is ${MAX_SUPPORTED_ORDER} (received degree ${effectiveDegree}).`,
    };
  }

  return {
    ok: true,
    coeffs,
    detectedFormat: 'array',
    degree: effectiveDegree,
  };
}

function parseSymbolicPolynomial(input: string, allowZeroOnly: boolean): ParseResult {
  // Normalize unicode minus, superscripts, multiplication asterisks, and spaces
  let expr = input
    .replace(/[−–—]/g, '-')
    .replace(/\*\*/g, '^')
    .replace(/·/g, '*')
    .replace(/\s+/g, '');

  // Replace unicode superscript digits with ^digits
  const superMap: Record<string, string> = {
    '⁰': '0',
    '¹': '1',
    '²': '2',
    '³': '3',
    '⁴': '4',
    '⁵': '5',
    '⁶': '6',
    '⁷': '7',
    '⁸': '8',
    '⁹': '9',
  };
  expr = expr.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, (m) => {
    return '^' + m.split('').map((ch) => superMap[ch] ?? ch).join('');
  });

  // Validate allowed characters
  if (/[^0-9sS+\-*/.^eE]/.test(expr)) {
    return {
      ok: false,
      error: 'Unsupported character in polynomial. Use variable s, +, -, ^, numbers, decimals, or fractions.',
    };
  }

  // Split into additive terms while respecting scientific notation exponents like 1e-3
  const terms: string[] = [];
  let current = '';
  for (let i = 0; i < expr.length; i++) {
    const ch = expr[i];
    const prev = i > 0 ? expr[i - 1] : '';
    if ((ch === '+' || ch === '-') && i > 0 && prev !== 'e' && prev !== 'E' && prev !== '^') {
      if (current) terms.push(current);
      current = ch;
    } else {
      current += ch;
    }
  }
  if (current) terms.push(current);

  const coeffByPower = new Map<number, Rational>();
  let maxPower = 0;

  for (const term of terms) {
    if (!term || term === '+' || term === '-') {
      return { ok: false, error: `Incomplete term "${term}" in polynomial.` };
    }

    const sMatch = term.match(/^([+-]?[^sS]*)\*?[sS](?:\^(\d+))?$/);
    if (sMatch) {
      let coeffStr = sMatch[1];
      const powerStr = sMatch[2];
      const power = powerStr !== undefined ? parseInt(powerStr, 10) : 1;

      if (power > MAX_SUPPORTED_ORDER) {
        return {
          ok: false,
          error: `Power s^${power} exceeds maximum supported order (${MAX_SUPPORTED_ORDER}).`,
        };
      }

      // Remove trailing '*' if present
      if (coeffStr.endsWith('*')) {
        coeffStr = coeffStr.slice(0, -1);
      }

      let coeff: Rational | null;
      if (coeffStr === '' || coeffStr === '+') {
        coeff = RAT_ONE;
      } else if (coeffStr === '-') {
        coeff = RAT_NEG_ONE;
      } else {
        coeff = ratFromString(coeffStr);
      }

      if (!coeff) {
        return { ok: false, error: `Could not parse coefficient in term "${term}".` };
      }

      maxPower = Math.max(maxPower, power);
      coeffByPower.set(power, ratAdd(coeffByPower.get(power) ?? RAT_ZERO, coeff));
    } else {
      // Constant term (no 's')
      if (/[sS]/.test(term)) {
        return { ok: false, error: `Invalid polynomial term "${term}". Use syntax like 5s^3 or -2.5s.` };
      }
      const coeff = ratFromString(term);
      if (!coeff) {
        return { ok: false, error: `Invalid constant term "${term}".` };
      }
      coeffByPower.set(0, ratAdd(coeffByPower.get(0) ?? RAT_ZERO, coeff));
    }
  }

  // Build descending array from maxPower down to 0
  const coeffs: Rational[] = [];
  for (let p = maxPower; p >= 0; p--) {
    coeffs.push(coeffByPower.get(p) ?? RAT_ZERO);
  }

  // Trim leading zeros that may result from cancelling terms like s^2 - s^2 + 3s + 1
  let firstNonZero = 0;
  while (firstNonZero < coeffs.length && ratIsZero(coeffs[firstNonZero])) {
    firstNonZero++;
  }

  if (firstNonZero === coeffs.length) {
    if (allowZeroOnly) {
      return { ok: true, coeffs: [RAT_ZERO], detectedFormat: 'polynomial', degree: 0 };
    }
    return { ok: false, error: 'Polynomial evaluates to identically zero.' };
  }

  const trimmed = coeffs.slice(firstNonZero);
  return {
    ok: true,
    coeffs: trimmed,
    detectedFormat: 'polynomial',
    degree: trimmed.length - 1,
  };
}

/**
 * Strips leading zeros from descending-power coefficient array.
 */
export function trimLeadingZeros(coeffs: Rational[]): {
  trimmed: Rational[];
  strippedCount: number;
} {
  let idx = 0;
  while (idx < coeffs.length - 1 && ratIsZero(coeffs[idx])) {
    idx++;
  }
  return {
    trimmed: coeffs.slice(idx),
    strippedCount: idx,
  };
}

/**
 * Adds two descending-power polynomials right-aligned by power of s.
 */
export function addDescendingPolys(a: Rational[], b: Rational[]): Rational[] {
  const maxLen = Math.max(a.length, b.length);
  const res: Rational[] = [];
  for (let i = 0; i < maxLen; i++) {
    const aIdx = i - (maxLen - a.length);
    const bIdx = i - (maxLen - b.length);
    const ca = aIdx >= 0 ? a[aIdx] : RAT_ZERO;
    const cb = bIdx >= 0 ? b[bIdx] : RAT_ZERO;
    res.push(ratAdd(ca, cb));
  }
  return res;
}

/**
 * Formats a descending-power polynomial [a_0, a_1, ..., a_n] into crisp LaTeX.
 */
export function formatPolyLatex(
  coeffs: Rational[],
  variable = 's',
  useDecimal = false
): string {
  const degree = coeffs.length - 1;
  const parts: string[] = [];

  for (let i = 0; i < coeffs.length; i++) {
    const c = coeffs[i];
    if (ratIsZero(c)) continue;
    const power = degree - i;
    const isNeg = c.num < 0n;
    const absC = ratAbs(c);
    const isFirst = parts.length === 0;
    const signStr = isNeg ? (isFirst ? '-' : ' - ') : isFirst ? '' : ' + ';

    const isOne = absC.num === 1n && absC.den === 1n;
    const coeffStr = useDecimal
      ? formatDecimal(ratToNumber(absC), 4)
      : ratToLatex(absC);

    if (power === 0) {
      parts.push(`${signStr}${coeffStr}`);
    } else if (power === 1) {
      parts.push(`${signStr}${isOne ? '' : coeffStr}${variable}`);
    } else {
      parts.push(`${signStr}${isOne ? '' : coeffStr}${variable}^{${power}}`);
    }
  }

  return parts.length > 0 ? parts.join('') : '0';
}

/**
 * Formats an auxiliary polynomial given sparse coefficients starting at `startPower` stepping by -2.
 */
export function formatAuxPolyLatex(
  rowCoeffs: Rational[],
  startPower: number,
  useDecimal = false
): string {
  const dense: Rational[] = Array(startPower + 1).fill(RAT_ZERO);
  for (let i = 0; i < rowCoeffs.length; i++) {
    const power = startPower - 2 * i;
    if (power >= 0) {
      dense[startPower - power] = rowCoeffs[i];
    }
  }
  return formatPolyLatex(dense, 's', useDecimal);
}
