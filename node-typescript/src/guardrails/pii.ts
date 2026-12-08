export type PiiType = "TFN" | "MEDICARE";

export interface PiiMatch {
  type: PiiType;
  placeholder: string;
}

export interface MaskResult {
  text: string;
  found: PiiMatch[];
}

const MEDICARE_PATTERN = /\b\d{10}\b/g;
const TFN_PATTERN = /\b\d{9}\b/g;

export function detectAndMask(text: string): MaskResult {
  const found: PiiMatch[] = [];
  const placeholders = new Map<string, string>();
  const counts: Record<PiiType, number> = { TFN: 0, MEDICARE: 0 };

  const replaceWith = (type: PiiType) => (match: string) => {
    const key = `${type}:${match}`;
    let placeholder = placeholders.get(key);
    if (!placeholder) {
      counts[type] += 1;
      placeholder = `[${type}_${counts[type]}]`;
      placeholders.set(key, placeholder);
      found.push({ type, placeholder });
    }
    return placeholder;
  };

  let masked = text.replace(MEDICARE_PATTERN, replaceWith("MEDICARE"));
  masked = masked.replace(TFN_PATTERN, replaceWith("TFN"));
  return { text: masked, found };
}
