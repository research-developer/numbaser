import { Base, DigitAlphabet, IntegerBase } from "./bases";
import { ConvertedNumber, encodeNumberTo, encodeRationalTo } from "./conversion";

export type ScaleSource =
  | { kind: "rational"; num: bigint; den: bigint; numeric: number }
  | { kind: "numeric"; numeric: number };

export interface Variant {
  id: string;
  label: string;
  value: string;
}

const SUBSCRIPT_DIGITS: Record<string, string> = {
  "0": "₀",
  "1": "₁",
  "2": "₂",
  "3": "₃",
  "4": "₄",
  "5": "₅",
  "6": "₆",
  "7": "₇",
  "8": "₈",
  "9": "₉",
};

function subscript(n: number | string): string {
  return String(n)
    .split("")
    .map((c) => SUBSCRIPT_DIGITS[c] ?? c)
    .join("");
}

// Format a ConvertedNumber using a given digit alphabet, without grouping.
export function formatWithAlphabet(n: ConvertedNumber, alphabet: DigitAlphabet, baseId?: string): string {
  const sign = n.sign < 0 ? "-" : "";
  if (baseId === "sex") {
    const intStr = n.intDigits.map((d) => alphabet.digits[d]).join(":");
    const fracStr = n.fracDigits.length ? "." + n.fracDigits.map((d) => alphabet.digits[d]).join(":") : "";
    return sign + intStr + fracStr;
  }
  const intStr = n.intDigits.map((d) => alphabet.digits[d]).join("");
  const fracStr = n.fracDigits.length ? "." + n.fracDigits.map((d) => alphabet.digits[d]).join("") : "";
  return sign + intStr + fracStr;
}

// Group integer part every `groupSize` from the right; group fractional part
// every `groupSize` from the left. Uses thin space U+2009.
const THIN_SPACE = "\u2009";

function groupFormatted(formatted: string, groupSize: number): string {
  let sign = "";
  let body = formatted;
  if (body.startsWith("-")) {
    sign = "-";
    body = body.slice(1);
  }
  const [intPart, fracPart] = body.split(".");
  const groupedInt = intPart.replace(new RegExp(`\\B(?=(.{${groupSize}})+$)`, "g"), THIN_SPACE);
  const groupedFrac = fracPart
    ? fracPart
        .replace(new RegExp(`(.{${groupSize}})`, "g"), `$1${THIN_SPACE}`)
        .replace(new RegExp(`${THIN_SPACE}$`), "")
    : "";
  return sign + groupedInt + (groupedFrac ? "." + groupedFrac : "");
}

function annotateBase(formatted: string, base: Base): string {
  if (base.kind === "integer") return formatted + subscript(base.radix);
  return formatted + `₍${base.symbol}₎`;
}

// --- Layer 1: renderings of the primary value ------------------------------

export function renderingVariants(n: ConvertedNumber, base: Base): Variant[] {
  const out: Variant[] = [];
  const primaryAlphabet = base.digitAlphabets[0];
  const primaryStr = formatWithAlphabet(n, primaryAlphabet, base.id);
  out.push({ id: `primary-${primaryAlphabet.id}`, label: primaryAlphabet.label, value: primaryStr });

  // Alternate alphabets.
  for (const alt of base.digitAlphabets.slice(1)) {
    out.push({
      id: `alt-${alt.id}`,
      label: alt.label,
      value: formatWithAlphabet(n, alt, base.id),
    });
  }

  // Grouped (integer bases that specify groupSize).
  if (base.kind === "integer" && base.groupSize && base.id !== "sex") {
    out.push({
      id: "grouped",
      label: `Grouped (every ${base.groupSize})`,
      value: groupFormatted(primaryStr, base.groupSize),
    });
  }

  // Annotated (with base subscript or symbol).
  out.push({
    id: "annotated",
    label: "Base-annotated",
    value: annotateBase(primaryStr, base),
  });

  return out;
}

// --- Layer 2: scale variants -----------------------------------------------

interface ScaleSpec {
  id: string;
  label: (to: Base) => string;
  // Exact path: used only when both input and output are integer bases.
  exactNum: (to: IntegerBase) => bigint;
  exactDen: (to: IntegerBase) => bigint;
  // Numeric path: used when either side is irrational.
  numericNum: (to: Base) => number;
  numericDen: (to: Base) => number;
}

const lit = (n: bigint) => () => n;
const litN = (n: number) => () => n;

const SCALES: ScaleSpec[] = [
  {
    id: "half",
    label: () => "× 1/2",
    exactNum: lit(1n),
    exactDen: lit(2n),
    numericNum: litN(1),
    numericDen: litN(2),
  },
  {
    id: "third",
    label: () => "× 1/3",
    exactNum: lit(1n),
    exactDen: lit(3n),
    numericNum: litN(1),
    numericDen: litN(3),
  },
  {
    id: "double",
    label: () => "× 2",
    exactNum: lit(2n),
    exactDen: lit(1n),
    numericNum: litN(2),
    numericDen: litN(1),
  },
  {
    id: "triple",
    label: () => "× 3",
    exactNum: lit(3n),
    exactDen: lit(1n),
    numericNum: litN(3),
    numericDen: litN(1),
  },
  {
    id: "base-up",
    label: (to) => `× ${to.kind === "integer" ? to.radix : to.symbol} (output base)`,
    exactNum: (to) => BigInt(to.radix),
    exactDen: lit(1n),
    numericNum: (to) => to.radix,
    numericDen: litN(1),
  },
  {
    id: "base-down",
    label: (to) => `÷ ${to.kind === "integer" ? to.radix : to.symbol} (output base)`,
    exactNum: lit(1n),
    exactDen: (to) => BigInt(to.radix),
    numericNum: litN(1),
    numericDen: (to) => to.radix,
  },
];

export function scaleVariants(source: ScaleSource, to: Base): Variant[] {
  const out: Variant[] = [];

  for (const spec of SCALES) {
    let str: string;
    try {
      if (source.kind === "rational" && to.kind === "integer") {
        const mulNum = spec.exactNum(to);
        const mulDen = spec.exactDen(to);
        const scaledNum = source.num * mulNum;
        const scaledDen = source.den * mulDen;
        const encoded = encodeRationalTo(scaledNum, scaledDen, to);
        str = formatWithAlphabet(encoded, to.digitAlphabets[0], to.id);
      } else {
        // Numeric path: scale the numeric value and encode. No BigInt here, so
        // irrational output bases (π, φ, e, …) don't crash.
        const mulNum = spec.numericNum(to);
        const mulDen = spec.numericDen(to);
        const scaled = (source.numeric * mulNum) / mulDen;
        str = formatWithAlphabet(encodeNumberTo(scaled, to), to.digitAlphabets[0], to.id);
      }
    } catch (e) {
      str = `— (${e instanceof Error ? e.message : String(e)})`;
    }
    out.push({ id: `scale-${spec.id}`, label: spec.label(to), value: str });
  }
  return out;
}
