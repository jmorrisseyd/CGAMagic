import { MATCH_TEMPLATE_KINDS } from "../storage/sets";
import type { AnySet } from "../types";

/** One-line description of a set, for the lists on the home screen. */
export function summarise(set: AnySet): string {
  switch (set.kind) {
    case "match": {
      const n = set.pairs.length;
      return `${MATCH_TEMPLATE_KINDS[set.template].name} · ${n} pair${
        n === 1 ? "" : "s"
      } · ${set.leftLabel} ↔ ${set.rightLabel}`;
    }
    case "grid":
      return `Grid Match · ${set.rowHeaders.length} × ${set.colHeaders.length}`;
    case "multichoice": {
      const n = set.questions.length;
      return `Multi-Choice · ${n} question${n === 1 ? "" : "s"}`;
    }
    case "mixgap": {
      const n = set.text.trim() ? set.text.trim().split(/\s+/).length : 0;
      return `Mix & Gap · ${n} word${n === 1 ? "" : "s"} · ${set.gaps.length} gap${
        set.gaps.length === 1 ? "" : "s"
      }`;
    }
    default:
      return "";
  }
}

/**
 * Lower case with accents removed, so "espanol" finds "Español", and "&"
 * read as "and", so "family and routine" finds "Family & Routine".
 */
export function fold(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/&/g, " and ");
}

/** True when every word of the query appears somewhere in the given texts. */
export function matchesQuery(query: string, texts: string[]): boolean {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const haystack = fold(texts.join(" "));
  return words.every((w) => haystack.includes(w));
}
