/**
 * Base registry — all numeral bases offered in the dropdowns, both integer
 * radixes and a few irrational/transcendental constants.
 */

// A DigitAlphabet is a per-base mapping from position (0..ceil(radix)-1) to a
// displayable character / string. Parsing uses the same table in reverse.
// Entries must be unique per alphabet; the first entry in a Base's
// `digitAlphabets` list is treated as canonical.
export interface DigitAlphabet {
  id: string;
  label: string; // shown as the variant label in the UI
  digits: string[]; // digits[0]='0', digits[1]='1', etc.
}

export interface IntegerBase {
  kind: "integer";
  id: string;
  name: string;
  radix: number;
  digitAlphabets: DigitAlphabet[];
  groupSize?: number; // for grouped variant (e.g. 3 for decimal, 4 for dozenal, 2 for hex)
}

export interface IrrationalBase {
  kind: "irrational";
  id: string;
  name: string;
  symbol: string;
  radix: number; // numeric value, e.g. Math.PI
  digitAlphabets: DigitAlphabet[];
}

export type Base = IntegerBase | IrrationalBase;

// --- Alphabets -------------------------------------------------------------

const ASCII_UPPER = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
const ASCII_LOWER = "0123456789abcdefghijklmnopqrstuvwxyz".split("");

function asciiAlphabet(radix: number, which: "upper" | "lower" = "upper"): DigitAlphabet {
  const src = which === "upper" ? ASCII_UPPER : ASCII_LOWER;
  return {
    id: which === "upper" ? "ascii" : "ascii-lower",
    label: which === "upper" ? "ASCII (0-9, A-Z)" : "ASCII lowercase (0-9, a-z)",
    digits: src.slice(0, radix),
  };
}

const DOZENAL_ASCII: DigitAlphabet = {
  id: "doz-ab",
  label: "ASCII (A, B)",
  digits: "0123456789AB".split(""),
};

const DOZENAL_XE: DigitAlphabet = {
  id: "doz-xe",
  label: "Traditional (X, E)",
  digits: "0123456789XE".split(""),
};

const DOZENAL_PITMAN: DigitAlphabet = {
  id: "doz-pitman",
  label: "Pitman (↊, ↋)",
  digits: ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "↊", "↋"],
};

// For sexagesimal we don't have single-character digits for 10..59 — we
// represent each digit as a zero-padded decimal number and join with ":".
// This alphabet entry is a marker; the formatter special-cases `kind === "sexagesimal"`
// via the base id, so the digits[] array here just lists decimal pairs for
// convenience.
const SEXAGESIMAL_COLON: DigitAlphabet = {
  id: "sex-colon",
  label: "Colon groups (e.g. 12:34:56)",
  digits: Array.from({ length: 60 }, (_, i) => (i < 10 ? `0${i}` : `${i}`)),
};

// --- Bases -----------------------------------------------------------------

function makeInteger(id: string, name: string, radix: number, extra: Partial<IntegerBase> = {}): IntegerBase {
  return {
    kind: "integer",
    id,
    name,
    radix,
    digitAlphabets: extra.digitAlphabets ?? [asciiAlphabet(radix, "upper")],
    groupSize: extra.groupSize,
  };
}

export const BASES: Base[] = [
  makeInteger("bin", "Binary", 2, { groupSize: 4 }),
  makeInteger("ter", "Ternary", 3),
  makeInteger("qua", "Quaternary", 4),
  makeInteger("qui", "Quinary", 5),
  makeInteger("sen", "Senary", 6),
  makeInteger("sep", "Septenary", 7),
  makeInteger("oct", "Octal", 8, { groupSize: 3 }),
  makeInteger("non", "Nonary", 9),
  makeInteger("dec", "Decimal", 10, { groupSize: 3 }),
  makeInteger("und", "Undecimal", 11),
  makeInteger("doz", "Dozenal", 12, {
    groupSize: 4,
    digitAlphabets: [DOZENAL_ASCII, DOZENAL_XE, DOZENAL_PITMAN],
  }),
  makeInteger("tri", "Tridecimal", 13),
  makeInteger("hex", "Hexadecimal", 16, {
    groupSize: 2,
    digitAlphabets: [asciiAlphabet(16, "upper"), asciiAlphabet(16, "lower")],
  }),
  makeInteger("vig", "Vigesimal", 20),
  makeInteger("b36", "Base 36", 36, {
    digitAlphabets: [asciiAlphabet(36, "upper"), asciiAlphabet(36, "lower")],
  }),
  {
    kind: "integer",
    id: "sex",
    name: "Sexagesimal",
    radix: 60,
    digitAlphabets: [SEXAGESIMAL_COLON],
    groupSize: undefined,
  },
  // Irrational bases — digits go from 0 to ceil(radix)-1 using ASCII.
  {
    kind: "irrational",
    id: "phi",
    name: "Golden ratio",
    symbol: "φ",
    radix: (1 + Math.sqrt(5)) / 2,
    digitAlphabets: [asciiAlphabet(2)],
  },
  {
    kind: "irrational",
    id: "eul",
    name: "Euler (e)",
    symbol: "e",
    radix: Math.E,
    digitAlphabets: [asciiAlphabet(3)],
  },
  {
    kind: "irrational",
    id: "pi",
    name: "Pi (π)",
    symbol: "π",
    radix: Math.PI,
    digitAlphabets: [asciiAlphabet(4)],
  },
  {
    kind: "irrational",
    id: "tau",
    name: "Tau (τ)",
    symbol: "τ",
    radix: Math.PI * 2,
    digitAlphabets: [asciiAlphabet(7)],
  },
  {
    kind: "irrational",
    id: "sr2",
    name: "√2",
    symbol: "√2",
    radix: Math.SQRT2,
    digitAlphabets: [asciiAlphabet(2)],
  },
  {
    kind: "irrational",
    id: "sr3",
    name: "√3",
    symbol: "√3",
    radix: Math.sqrt(3),
    digitAlphabets: [asciiAlphabet(2)],
  },
];

export const DEFAULT_FROM_ID = "dec";
export const DEFAULT_TO_ID = "doz";

export function getBase(id: string): Base {
  const b = BASES.find((x) => x.id === id);
  if (!b) throw new Error(`Unknown base id: ${id}`);
  return b;
}

// Human label for dropdown items: "Dozenal (12)" / "Pi (π ≈ 3.14159)".
export function dropdownLabel(b: Base): string {
  if (b.kind === "integer") return `${b.name} (${b.radix})`;
  return `${b.name} (${b.symbol} ≈ ${b.radix.toFixed(5)})`;
}
