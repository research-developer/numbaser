# Numbaser

A Raycast extension for converting numbers between numeral bases — both
common integer bases (binary, octal, decimal, dozenal, hex, …) and
irrational / transcendental bases (π, e, φ, √2, √3, τ).

## Features

- **From** and **To** dropdowns listing every supported base.
- Defaults: **Decimal → Dozenal**.
- Live preview: result updates as you type.
- Rendering variants for the output base (alternate digit alphabets, grouped,
  base-annotated).
- Scaled variants of the result: × 1/2, × 1/3, × 2, × 3, × base, ÷ base.
- Copy any variant to the clipboard from the Action panel.

## Dozenal digit alphabets

| Variant     | Ten | Eleven |
|-------------|-----|--------|
| ASCII       | `A` | `B`    |
| Traditional | `X` | `E`    |
| Pitman      | `↊` | `↋`    |

## Supported bases

Integer: 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 16, 20, 36, 60.
Irrational: π, e, φ (golden ratio), τ, √2, √3.

## Notes / limits

- Integer ↔ integer conversions use exact `BigInt` arithmetic.
- Conversions involving an irrational base use double-precision floating point
  (~15 significant digits) with a greedy positional algorithm.
- Fractional output is truncated at 18 places.
- Sexagesimal digits (0–59) are rendered as colon-separated zero-padded decimal
  groups, e.g. `12:34:56`.

## Development

```bash
cd plugin/numbaser
npm install
npm run dev
```

The command `Convert Base` will appear in Raycast.

## Icon

`assets/command-icon.png` is currently a placeholder copied from the iTerm
plugin. Replace with a 512×512 icon before publishing.
