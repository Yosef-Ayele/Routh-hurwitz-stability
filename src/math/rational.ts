export interface Rational {
  readonly num: bigint;
  readonly den: bigint; // always > 0n
}

export function absBigInt(a: bigint): bigint {
  return a < 0n ? -a : a;
}

export function gcdBigInt(a: bigint, b: bigint): bigint {
  let x = absBigInt(a);
  let y = absBigInt(b);
  while (y !== 0n) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x === 0n ? 1n : x;
}

export function lcmBigInt(a: bigint, b: bigint): bigint {
  if (a === 0n || b === 0n) return 0n;
  return absBigInt((a / gcdBigInt(a, b)) * b);
}

export function rat(num: bigint | number, den: bigint | number = 1n): Rational {
  const n = typeof num === 'bigint' ? num : BigInt(Math.trunc(num));
  const d = typeof den === 'bigint' ? den : BigInt(Math.trunc(den));
  if (d === 0n) {
    throw new Error('Division by zero in Rational construction');
  }
  if (n === 0n) {
    return { num: 0n, den: 1n };
  }
  const sign = d < 0n ? -1n : 1n;
  const g = gcdBigInt(n, d);
  return {
    num: (n * sign) / g,
    den: (d * sign) / g,
  };
}

export const RAT_ZERO: Rational = { num: 0n, den: 1n };
export const RAT_ONE: Rational = { num: 1n, den: 1n };
export const RAT_NEG_ONE: Rational = { num: -1n, den: 1n };

export function ratFromString(raw: string): Rational | null {
  const s = raw.trim();
  if (!s) return null;

  // Fraction form: a/b
  if (s.includes('/')) {
    const parts = s.split('/');
    if (parts.length !== 2) return null;
    const n = ratFromString(parts[0]);
    const d = ratFromString(parts[1]);
    if (!n || !d || d.num === 0n) return null;
    return ratDiv(n, d);
  }

  // Decimal or scientific notation: [+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?
  const match = s.match(/^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:[eE]([+-]?\d+))?$/);
  if (!match) return null;

  const sign = match[1] === '-' ? -1n : 1n;
  const intPart = match[2] ?? '';
  const fracPart = match[3] ?? match[4] ?? '';
  const expPart = match[5] ? parseInt(match[5], 10) : 0;

  if (Math.abs(expPart) > 30) return null;

  const digits = (intPart + fracPart).replace(/^0+(?=\d)/, '') || '0';
  let numerator = BigInt(digits) * sign;
  const powerOf10 = expPart - fracPart.length;

  let denominator = 1n;
  if (powerOf10 >= 0) {
    numerator *= 10n ** BigInt(powerOf10);
  } else {
    denominator = 10n ** BigInt(-powerOf10);
  }

  return rat(numerator, denominator);
}

export function ratAdd(a: Rational, b: Rational): Rational {
  if (a.num === 0n) return b;
  if (b.num === 0n) return a;
  return rat(a.num * b.den + b.num * a.den, a.den * b.den);
}

export function ratSub(a: Rational, b: Rational): Rational {
  if (b.num === 0n) return a;
  return rat(a.num * b.den - b.num * a.den, a.den * b.den);
}

export function ratMul(a: Rational, b: Rational): Rational {
  if (a.num === 0n || b.num === 0n) return RAT_ZERO;
  return rat(a.num * b.num, a.den * b.den);
}

export function ratDiv(a: Rational, b: Rational): Rational {
  if (b.num === 0n) {
    throw new Error('Division by zero in Rational division');
  }
  if (a.num === 0n) return RAT_ZERO;
  return rat(a.num * b.den, a.den * b.num);
}

export function ratNeg(a: Rational): Rational {
  return a.num === 0n ? RAT_ZERO : { num: -a.num, den: a.den };
}

export function ratAbs(a: Rational): Rational {
  return a.num < 0n ? { num: -a.num, den: a.den } : a;
}

export function ratIsZero(a: Rational): boolean {
  return a.num === 0n;
}

export function ratSign(a: Rational): -1 | 0 | 1 {
  if (a.num > 0n) return 1;
  if (a.num < 0n) return -1;
  return 0;
}

export function ratEquals(a: Rational, b: Rational): boolean {
  return a.num === b.num && a.den === b.den;
}

export function ratToNumber(a: Rational): number {
  if (a.num === 0n) return 0;
  // Scale safely when BigInts exceed Number.MAX_SAFE_INTEGER
  const absN = absBigInt(a.num);
  const absD = a.den;
  const maxSafe = 10n ** 15n;
  if (absN <= maxSafe && absD <= maxSafe) {
    return Number(a.num) / Number(a.den);
  }
  const nStr = absN.toString();
  const dStr = absD.toString();
  const shift = Math.max(nStr.length, dStr.length) - 15;
  const scale = 10n ** BigInt(Math.max(0, shift));
  const scaledN = Number(a.num / scale);
  const scaledD = Number(a.den / scale);
  if (scaledD === 0) {
    return parseFloat(nStr) / parseFloat(dStr) * (a.num < 0n ? -1 : 1);
  }
  return scaledN / scaledD;
}

export function ratToLatex(a: Rational): string {
  if (a.den === 1n) {
    return a.num.toString();
  }
  if (a.num < 0n) {
    return `-\\frac{${(-a.num).toString()}}{${a.den.toString()}}`;
  }
  return `\\frac{${a.num.toString()}}{${a.den.toString()}}`;
}

export function ratToPlain(a: Rational): string {
  if (a.den === 1n) return a.num.toString();
  return `${a.num.toString()}/${a.den.toString()}`;
}

export function formatDecimal(val: number, maxDecimals = 4): string {
  if (!Number.isFinite(val)) {
    return val > 0 ? '+∞' : val < 0 ? '-∞' : 'NaN';
  }
  if (Math.abs(val) < 1e-12) return '0';
  if (Math.abs(val) >= 1e7 || (Math.abs(val) > 0 && Math.abs(val) < 1e-4)) {
    return val.toExponential(3);
  }
  const rounded = Number(val.toFixed(maxDecimals));
  return rounded.toString();
}
