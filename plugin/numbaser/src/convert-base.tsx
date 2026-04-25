import { useEffect, useMemo } from "react";
import { Action, ActionPanel, Cache, Detail, Icon, LaunchProps } from "@raycast/api";
import { Base, BASES, DEFAULT_FROM_ID, DEFAULT_TO_ID, getBase, IntegerBase } from "./bases";
import { encodeNumberTo, encodeRationalTo, parseAsNumber, parseAsRational } from "./conversion";
import { renderingVariants, scaleVariants, ScaleSource, Variant } from "./variants";

const cache = new Cache({ namespace: "base-converter" });
const LAST_FROM_KEY = "lastFromBase";
const LAST_TO_KEY = "lastToBase";
const SENTINEL = "__last__";

function resolveBaseId(argId: string | undefined, cacheKey: string, fallback: string): string {
  const raw = (argId || "").trim();
  if (raw && raw !== SENTINEL) return raw;
  const cached = cache.get(cacheKey) ?? undefined;
  if (cached && BASES.some((b) => b.id === cached)) return cached;
  return fallback;
}

interface Args {
  value: string;
  fromBase: string;
  toBase: string;
}

interface Computed {
  from: Base;
  to: Base;
  valueText: string;
  unitText: string;
  error: string | undefined;
  primary: Variant | undefined;
  renderings: Variant[];
  scales: Variant[];
}

// Split "value*unit" or "value" on the first '*'. Whitespace tolerated.
// If no '*', unit defaults to "1".
function splitValueAndUnit(raw: string): { value: string; unit: string } {
  const trimmed = raw.trim();
  const idx = trimmed.indexOf("*");
  if (idx === -1) return { value: trimmed, unit: "1" };
  const value = trimmed.slice(0, idx).trim();
  const unit = trimmed.slice(idx + 1).trim() || "1";
  return { value, unit };
}

export default function Command(props: LaunchProps<{ arguments: Args }>) {
  const { value, unit } = splitValueAndUnit(props.arguments.value ?? "");
  const fromId = resolveBaseId(props.arguments.fromBase, LAST_FROM_KEY, DEFAULT_FROM_ID);
  const toId = resolveBaseId(props.arguments.toBase, LAST_TO_KEY, DEFAULT_TO_ID);

  useEffect(() => {
    cache.set(LAST_FROM_KEY, fromId);
    cache.set(LAST_TO_KEY, toId);
  }, [fromId, toId]);

  const computed: Computed = useMemo(() => {
    const from = getBase(fromId);
    const to = getBase(toId);
    const empty: Computed = {
      from,
      to,
      valueText: value,
      unitText: unit,
      error: undefined,
      primary: undefined,
      renderings: [],
      scales: [],
    };
    if (value === "") return { ...empty, error: "Enter a number to convert." };

    try {
      const canExact = from.kind === "integer" && to.kind === "integer";
      let renderings: Variant[];
      let scales: Variant[];

      if (canExact) {
        const v = parseAsRational(value, from as IntegerBase);
        const u = parseAsRational(unit, from as IntegerBase);
        const num = v.num * u.num;
        const den = v.den * u.den;
        const encoded = encodeRationalTo(num, den, to as IntegerBase);
        renderings = renderingVariants(encoded, to);
        const numeric = (Number(v.num) / Number(v.den)) * (Number(u.num) / Number(u.den));
        const source: ScaleSource = { kind: "rational", num, den, numeric };
        scales = scaleVariants(source, to);
      } else {
        const vNum = parseAsNumber(value, from);
        const uNum = parseAsNumber(unit, from);
        const combined = vNum * uNum;
        const encoded = encodeNumberTo(combined, to);
        renderings = renderingVariants(encoded, to);
        const source: ScaleSource = { kind: "numeric", numeric: combined };
        scales = scaleVariants(source, to);
      }

      return { ...empty, primary: renderings[0], renderings, scales };
    } catch (e) {
      return { ...empty, error: e instanceof Error ? e.message : String(e) };
    }
  }, [value, unit, fromId, toId]);

  const additional: Variant[] = [...computed.renderings.slice(1), ...computed.scales];
  const markdown = buildMarkdown(computed, additional);

  return (
    <Detail
      navigationTitle={`Convert Base · ${computed.from.name} → ${computed.to.name}`}
      markdown={markdown}
      actions={
        <ActionPanel>
          {computed.primary && (
            <Action.CopyToClipboard
              title={`Copy ${computed.primary.label} (${computed.to.name})`}
              content={computed.primary.value}
              icon={Icon.Clipboard}
            />
          )}
          {additional.map((v) => (
            <Action.CopyToClipboard key={v.id} title={`Copy ${v.label}`} content={v.value} icon={Icon.Clipboard} />
          ))}
        </ActionPanel>
      }
    />
  );
}

function buildMarkdown(computed: Computed, additional: Variant[]): string {
  const lines: string[] = [];
  const display =
    computed.unitText !== "1"
      ? `\`${computed.valueText}\` × \`${computed.unitText}\``
      : `\`${computed.valueText || "—"}\``;
  lines.push(`### ${display} _${computed.from.name}_ → _${computed.to.name}_`);
  lines.push("");

  if (computed.error) {
    lines.push(`> ⚠️ ${computed.error}`);
    return lines.join("\n");
  }

  if (computed.primary) {
    lines.push("## " + escapeMd(computed.primary.value));
    lines.push("");
    lines.push(`_${computed.primary.label}_`);
    lines.push("");
  }

  if (additional.length > 0) {
    lines.push("---");
    lines.push("");
    lines.push(twoColumnTable(additional));
  }

  return lines.join("\n");
}

function twoColumnTable(items: Variant[]): string {
  const rows: string[] = [];
  rows.push("|   |   |   |   |");
  rows.push("| --: | :-- | --: | :-- |");
  for (let i = 0; i < items.length; i += 2) {
    const left = items[i];
    const right = items[i + 1];
    const cells = [
      `**${escapeMd(left.label)}**`,
      `\`${escapeMd(left.value)}\``,
      right ? `**${escapeMd(right.label)}**` : "",
      right ? `\`${escapeMd(right.value)}\`` : "",
    ];
    rows.push(`| ${cells.join(" | ")} |`);
  }
  return rows.join("\n");
}

function escapeMd(s: string): string {
  return s.replace(/\|/g, "\\|");
}
