import { Base, DigitAlphabet, IntegerBase } from "./bases";

export interface ConvertedNumber {
  sign: 1 | -1;
  intDigits: number[]; // most-significant first
  fracDigits: number[]; // order after radix point
}

export type ConvertResult = { ok: true; value: ConvertedNumber; numeric: number } | { ok: false; error: string };

// --- Parsing ---------------------------------------------------------------

interface Parsed {
  sign: 1 | -1;
  intDigits: number[];
  fracDigits: number[];
}

function parseSexagesimal(raw: string): Parsed {
  // Format: optional sign, colon-separated decimal groups, optional ".decimal-frac".
  let s = raw.trim();
  if (!s) throw new Error("Empty input");
  let sign: 1 | -1 = 1;
  if (s.startsWith("-")) {
    sign = -1;
    s = s.slice(1);
  } else if (s.startsWith("+")) {
    s = s.slice(1);
  }
  const [intRaw, fracRaw = ""] = s.split(".");
  const intGroups = intRaw.split(":");
  const intDigits: number[] = [];
  for (const g of intGroups) {
    if (!/^\d+$/.test(g)) throw new Error(`'${g}' is not a valid sexagesimal group`);
    const v = parseInt(g, 10);
    if (v >= 60) throw new Error(`'${v}' is >= 60 in sexagesimal`);
    intDigits.push(v);
  }
  const fracDigits: number[] = [];
  if (fracRaw) {
    // Fractional part in sexagesimal is also colon-separated groups.
    const fracGroups = fracRaw.split(":");
    for (const g of fracGroups) {
      if (!/^\d+$/.test(g)) throw new Error(`'${g}' is not a valid sexagesimal group`);
      const v = parseInt(g, 10);
      if (v >= 60) throw new Error(`'${v}' is >= 60 in sexagesimal`);
      fracDigits.push(v);
    }
  }
  return { sign, intDigits, fracDigits };
}

function buildLookup(alphabets: DigitAlphabet[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const a of alphabets) {
    a.digits.forEach((ch, i) => {
      map.set(ch, i);
      // Case-insensitive fallback where it doesn't collide.
      const lower = ch.toLowerCase();
      const upper = ch.toUpperCase();
      if (!map.has(lower)) map.set(lower, i);
      if (!map.has(upper)) map.set(upper, i);
    });
  }
  return map;
}

function parseGeneric(raw: string, base: Base): Parsed {
  let s = raw.trim();
  if (!s) throw new Error("Empty input");
  let sign: 1 | -1 = 1;
  if (s.startsWith("-")) {
    sign = -1;
    s = s.slice(1);
  } else if (s.startsWith("+")) {
    s = s.slice(1);
  }
  const [intRaw, fracRaw = ""] = s.split(".");
  const lookup = buildLookup(base.digitAlphabets);

  const intDigits = digitsFromString(intRaw, lookup, base);
  const fracDigits = fracRaw ? digitsFromString(fracRaw, lookup, base) : [];
  if (intDigits.length === 0) intDigits.push(0);
  return { sign, intDigits, fracDigits };
}

function digitsFromString(s: string, lookup: Map<string, number>, base: Base): number[] {
  const out: number[] = [];
  // Use codepoint iteration so Pitman (↊, ↋) is a single token.
  for (const ch of [...s]) {
    // Tolerate separators users might paste.
    if (ch === "," || ch === "_" || ch === " " || ch === " ") continue;
    const v = lookup.get(ch);
    if (v === undefined) {
      throw new Error(`'${ch}' is not a valid digit in ${base.name}`);
    }
    // For integer bases, enforce digit < radix. For irrational, digit < ceil(radix).
    const limit = base.kind === "integer" ? base.radix : Math.ceil(base.radix);
    if (v >= limit) {
      throw new Error(`'${ch}' is not a valid digit in ${base.name}`);
    }
    out.push(v);
  }
  return out;
}

function parse(raw: string, base: Base): Parsed {
  if (base.id === "sex") return parseSexagesimal(raw);
  return parseGeneric(raw, base);
}

// --- Integer-exact path ----------------------------------------------------

function convertIntegerExact(p: Parsed, from: IntegerBase, to: IntegerBase): ConvertedNumber {
  const R = BigInt(from.radix);
  const T = BigInt(to.radix);

  let num = 0n;
  for (const d of p.intDigits) num = num * R + BigInt(d);
  let den = 1n;
  for (const d of p.fracDigits) {
    num = num * R + BigInt(d);
    den = den * R;
  }

  let intPart = num / den;
  let fracNum = num - intPart * den; // ≥ 0

  const intOut: number[] = [];
  if (intPart === 0n) intOut.push(0);
  while (intPart > 0n) {
    intOut.push(Number(intPart % T));
    intPart = intPart / T;
  }
  intOut.reverse();

  const fracOut: number[] = [];
  const maxFrac = 18;
  let count = 0;
  while (fracNum > 0n && count < maxFrac) {
    fracNum = fracNum * T;
    fracOut.push(Number(fracNum / den));
    fracNum = fracNum - (fracNum / den) * den;
    count++;
  }

  return { sign: p.sign, intDigits: intOut, fracDigits: fracOut };
}

// --- Irrational / numeric path --------------------------------------------

function evalAsNumber(p: Parsed, from: Base): number {
  const R = from.radix;
  let n = 0;
  for (const d of p.intDigits) n = n * R + d;
  let place = 1 / R;
  for (const d of p.fracDigits) {
    n += d * place;
    place /= R;
  }
  return p.sign * n;
}

function encodeGreedy(x: number, radix: number): ConvertedNumber {
  const sign: 1 | -1 = x < 0 ? -1 : 1;
  x = Math.abs(x);
  const digitSet = Math.ceil(radix);
  if (x === 0 || !isFinite(x)) return { sign, intDigits: [0], fracDigits: [] };

  // Find highest power k such that radix^k ≤ x. If x < 1, k = 0 (we emit leading "0").
  let k = 0;
  if (x >= 1) {
    k = Math.floor(Math.log(x) / Math.log(radix));
    // Correct for float drift.
    while (Math.pow(radix, k + 1) <= x) k++;
    while (Math.pow(radix, k) > x && k > 0) k--;
  }

  const precision = 18;
  const intDigits: number[] = [];
  const fracDigits: number[] = [];
  for (let i = k; i >= -precision; i--) {
    const p = Math.pow(radix, i);
    let d = Math.floor(x / p);
    if (d >= digitSet) d = digitSet - 1;
    if (d < 0) d = 0;
    x -= d * p;
    if (i >= 0) intDigits.push(d);
    else fracDigits.push(d);
  }

  // Trim trailing frac zeros.
  while (fracDigits.length > 0 && fracDigits[fracDigits.length - 1] === 0) fracDigits.pop();
  // Trim leading zeros (keep one).
  while (intDigits.length > 1 && intDigits[0] === 0) intDigits.shift();
  if (intDigits.length === 0) intDigits.push(0);
  return { sign, intDigits, fracDigits };
}

// --- Public API ------------------------------------------------------------

export function convert(input: string, from: Base, to: Base): ConvertResult {
  try {
    const parsed = parse(input, from);
    const numeric = evalAsNumber(parsed, from);
    let value: ConvertedNumber;
    if (from.kind === "integer" && to.kind === "integer") {
      value = convertIntegerExact(parsed, from, to);
    } else {
      value = encodeGreedy(numeric, to.radix);
    }
    return { ok: true, value, numeric };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

// Encode an already-numeric value directly into a target base. Used by the
// "scaled variants" layer so we don't re-parse.
export function encodeNumberTo(n: number, to: Base): ConvertedNumber {
  return encodeGreedy(n, to.radix);
}

// Encode a BigInt rational (num/den) exactly into an integer target base.
// Used for scale variants when both sides are integer-radix and the factor is rational.
export function encodeRationalTo(num: bigint, den: bigint, to: IntegerBase): ConvertedNumber {
  let sign: 1 | -1 = 1;
  if (num < 0n !== den < 0n) sign = -1;
  if (num < 0n) num = -num;
  if (den < 0n) den = -den;

  const T = BigInt(to.radix);
  let intPart = num / den;
  let fracNum = num - intPart * den;

  const intOut: number[] = [];
  if (intPart === 0n) intOut.push(0);
  while (intPart > 0n) {
    intOut.push(Number(intPart % T));
    intPart = intPart / T;
  }
  intOut.reverse();

  const fracOut: number[] = [];
  const maxFrac = 18;
  let count = 0;
  while (fracNum > 0n && count < maxFrac) {
    fracNum = fracNum * T;
    const d = fracNum / den;
    fracOut.push(Number(d));
    fracNum = fracNum - d * den;
    count++;
  }
  return { sign, intDigits: intOut, fracDigits: fracOut };
}

// Parse an input into an exact BigInt rational n/d — usable only when the
// source base is integer-radix. Used for scale variants.
export function parseAsRational(input: string, from: IntegerBase): { num: bigint; den: bigint } {
  const p = parse(input, from);
  const R = BigInt(from.radix);
  let num = 0n;
  for (const d of p.intDigits) num = num * R + BigInt(d);
  let den = 1n;
  for (const d of p.fracDigits) {
    num = num * R + BigInt(d);
    den = den * R;
  }
  if (p.sign < 0) num = -num;
  return { num, den };
}

// Parse an input as a JS number using the source base's positional value.
// Works for both integer and irrational source bases.
export function parseAsNumber(input: string, from: Base): number {
  const p = parse(input, from);
  return evalAsNumber(p, from);
}
