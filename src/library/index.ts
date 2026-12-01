/**
 * The built-in vocabulary library.
 *
 * Every set lives in its own JSON file under src/library, filed by where it
 * belongs in the menu:
 *
 *   src/library/<language>/<stage>/<module>/<set>.json
 *   e.g. src/library/spanish/gcse/02 Module 2 - Mi vida/01 Los trabajos.json
 *
 * The file is a set exported from the app (Export on the home page), so
 * adding a set to the library is: make it, export it, drop the file in the
 * right folder, push. Nothing else needs editing. See README.md here.
 *
 * Library sets are bundled with the app and read-only: they're played
 * straight from here, never copied into the browser's storage, so the
 * library can grow to hundreds of sets without touching each teacher's
 * storage quota. A teacher who wants to change one makes their own copy.
 */
import type { AnySet, Pair, Side } from "../types";

export const LANGUAGES = [
  { id: "french", name: "French" },
  { id: "spanish", name: "Spanish" },
  { id: "italian", name: "Italian" },
] as const;

export const STAGES = [
  { id: "year-7", name: "Year 7" },
  { id: "year-8", name: "Year 8" },
  { id: "year-9", name: "Year 9" },
  { id: "gcse", name: "GCSE" },
  { id: "a-level", name: "A Level" },
] as const;

export type LanguageId = (typeof LANGUAGES)[number]["id"];
export type StageId = (typeof STAGES)[number]["id"];

export interface LibrarySet {
  /** Stable id used in URLs, derived from the file's path. */
  id: string;
  language: LanguageId;
  stage: StageId;
  /** Module name as shown in the menu (folder name, minus any order number). */
  module: string;
  /** The module's folder name as filed, which keeps its order number. */
  moduleFolder: string;
  /** Set name as shown in the menu. */
  title: string;
  set: AnySet;
}

export interface LibraryModule {
  name: string;
  sets: LibrarySet[];
}

/** Every library id starts with this, so lookups know where to look. */
export const LIBRARY_PREFIX = "lib.";

export function isLibraryId(id: string): boolean {
  return id.startsWith(LIBRARY_PREFIX);
}

/** Natural order, so "2 …" sorts before "10 …" and "1.2" before "1.10". */
const byName = (a: string, b: string) =>
  a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });

/** "02 Module 2 - Mi vida" -> "Module 2 - Mi vida": a leading number only orders. */
export function displayName(name: string): string {
  return name.replace(/^\d+[\s_-]+(?=\S)/, "").trim();
}

/**
 * The name shown for a set. Exported sets carry their full context in the
 * title ("Spanish GCSE Module 6: A comprar"), which the menu already shows
 * as language, stage and module, so only the part after the first colon is
 * kept.
 */
export function setDisplayTitle(title: string, fallback: string): string {
  const colon = title.indexOf(": ");
  const short = (colon === -1 ? title : title.slice(colon + 2)).trim();
  if (!short) return fallback;
  return short[0].toLocaleUpperCase() + short.slice(1);
}

/** A URL-safe id from a file path: no slashes, spaces or accents. */
export function libraryIdFor(path: string): string {
  const slug = path
    .replace(/\.json$/i, "")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .split("/")
    .map((part) => part.replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""))
    .join(".");
  return LIBRARY_PREFIX + slug;
}

/** Kinds the app can play. Dialogues aren't built yet, so they're refused. */
const SET_KINDS = new Set(["match", "grid", "multichoice", "mixgap"]);

function isSide(value: unknown): value is Side {
  if (typeof value !== "object" || value === null) return false;
  const side = value as Record<string, unknown>;
  if (side.kind === "text") return typeof side.text === "string";
  if (side.kind === "image" || side.kind === "audio") return typeof side.mediaId === "string";
  return false;
}

/** Why a set from a file can't be used, or null if it's fine. */
function problemWith(set: Record<string, unknown>): string | null {
  if (!SET_KINDS.has(set.kind as string)) return "not a CGAMagic set (no recognised kind)";
  switch (set.kind) {
    case "match":
      if (!Array.isArray(set.pairs) || set.pairs.length === 0) return "has no pairs";
      if (!set.pairs.every((p) => isSide(p?.left) && isSide(p?.right))) {
        return "has a pair that isn't laid out as a CGAMagic export";
      }
      return null;
    case "grid":
      return Array.isArray(set.rowHeaders) && Array.isArray(set.colHeaders) && Array.isArray(set.cells)
        ? null
        : "is a grid without its headers or cells";
    case "multichoice":
      return Array.isArray(set.questions) && set.questions.length > 0 ? null : "has no questions";
    case "mixgap":
      return typeof set.text === "string" && set.text.trim() ? null : "has no passage";
    default:
      return null;
  }
}

/**
 * Pictures and sounds in library sets stay as the data URLs their export
 * file carries, keyed by a library-specific media id so they can't clash
 * with media in the browser's own storage.
 */
const libraryMedia = new Map<string, string>();

export function libraryMediaUrl(mediaId: string): string | undefined {
  return libraryMedia.get(mediaId);
}

function remapMedia(side: Side, prefix: string, media: Record<string, string>): Side {
  if ((side.kind === "image" || side.kind === "audio") && media[side.mediaId]) {
    const id = `${prefix}:${side.mediaId}`;
    libraryMedia.set(id, media[side.mediaId]);
    return { ...side, mediaId: id };
  }
  return side;
}

export interface LibraryProblem {
  path: string;
  reason: string;
}

/**
 * Builds the library from file contents keyed by path relative to
 * src/library (e.g. "spanish/gcse/Module 2/Los trabajos.json"). Separate
 * from the file loading so it can be tested with made-up files.
 */
export function buildLibrary(files: Record<string, unknown>): {
  sets: LibrarySet[];
  problems: LibraryProblem[];
} {
  const sets: LibrarySet[] = [];
  const problems: LibraryProblem[] = [];
  const seenIds = new Map<string, string>();

  for (const path of Object.keys(files).sort(byName)) {
    const parts = path.split("/");
    const fail = (reason: string) => problems.push({ path, reason });

    if (parts.length !== 4) {
      fail("should be at <language>/<stage>/<module>/<set>.json");
      continue;
    }
    const [language, stage, moduleFolder, fileName] = parts;
    if (!LANGUAGES.some((l) => l.id === language)) {
      fail(`"${language}" isn't one of: ${LANGUAGES.map((l) => l.id).join(", ")}`);
      continue;
    }
    if (!STAGES.some((s) => s.id === stage)) {
      fail(`"${stage}" isn't one of: ${STAGES.map((s) => s.id).join(", ")}`);
      continue;
    }

    const raw = files[path];
    const envelope =
      typeof raw === "object" && raw !== null && "set" in raw
        ? (raw as { set: unknown; media?: Record<string, string> })
        : { set: raw, media: {} };
    if (typeof envelope.set !== "object" || envelope.set === null) {
      fail("isn't a set exported from CGAMagic");
      continue;
    }
    const problem = problemWith(envelope.set as Record<string, unknown>);
    if (problem) {
      fail(problem);
      continue;
    }

    const id = libraryIdFor(path);
    const clash = seenIds.get(id);
    if (clash) {
      fail(`has the same name as ${clash} once accents and punctuation are ignored`);
      continue;
    }
    seenIds.set(id, path);

    const fallbackTitle = displayName(fileName.replace(/\.json$/i, ""));
    const fileSet = envelope.set as AnySet;
    const media = envelope.media ?? {};
    const title = setDisplayTitle(fileSet.title ?? "", fallbackTitle);
    // Pair IDs are made here rather than stored: random IDs in the files
    // were three-quarters of the library's download, as they don't
    // compress. They only need to tell the pairs of one set apart.
    const set: AnySet =
      fileSet.kind === "match"
        ? {
            ...fileSet,
            pairs: fileSet.pairs.map((p, i) => ({
              id: `${id}:${i}`,
              left: remapMedia(p.left, id, media),
              right: remapMedia(p.right, id, media),
            })),
          }
        : fileSet;

    sets.push({
      id,
      language: language as LanguageId,
      stage: stage as StageId,
      module: displayName(moduleFolder),
      moduleFolder,
      title,
      set: { ...set, id, title, createdAt: 0, updatedAt: 0 },
    });
  }

  return { sets: withAllVocab(sets, seenIds), problems };
}

/**
 * Adds an "All vocab" set to the end of every module with more than one
 * word-pair set, combining its sets without repeats. Built here rather
 * than stored, as a stored copy repeated every word in the module and
 * doubled the library's size. A module that has its own all-vocab file
 * keeps that instead.
 */
function withAllVocab(sets: LibrarySet[], seenIds: Map<string, string>): LibrarySet[] {
  const out: LibrarySet[] = [];
  let i = 0;
  while (i < sets.length) {
    const first = sets[i];
    let j = i;
    while (
      j < sets.length &&
      sets[j].language === first.language &&
      sets[j].stage === first.stage &&
      sets[j].moduleFolder === first.moduleFolder
    ) {
      out.push(sets[j]);
      j++;
    }
    const matches = sets.slice(i, j).flatMap((e) => (e.set.kind === "match" ? [e.set] : []));
    const id = libraryIdFor(`${first.language}/${first.stage}/${first.moduleFolder}/99 All vocab.json`);
    if (matches.length > 1 && !seenIds.has(id)) {
      const seen = new Set<string>();
      const pairs: Pair[] = [];
      for (const set of matches) {
        for (const p of set.pairs) {
          const key = `${pairKey(p.left)}\u0000${pairKey(p.right)}`;
          if (seen.has(key)) continue;
          seen.add(key);
          pairs.push({ ...p, id: `${id}:${pairs.length}` });
        }
      }
      const base = matches[0];
      out.push({
        id,
        language: first.language,
        stage: first.stage,
        module: first.module,
        moduleFolder: first.moduleFolder,
        title: "All vocab",
        set: { ...base, id, title: "All vocab", pairs, createdAt: 0, updatedAt: 0 },
      });
    }
    i = j;
  }
  return out;
}

/** Text compared without case, so "Hola" and "hola" count as one entry. */
function pairKey(side: Side): string {
  return side.kind === "text" ? `t:${side.text.trim().toLocaleLowerCase()}` : `${side.kind}:${side.mediaId}`;
}

// Vite bundles every JSON file under this folder at build time.
const modules = import.meta.glob("./**/*.json", { eager: true, import: "default" });
const files = Object.fromEntries(
  Object.entries(modules).map(([path, data]) => [path.replace(/^\.\//, ""), data]),
);

const built = buildLibrary(files);

/** Every set in the library, in menu order. */
export const LIBRARY: readonly LibrarySet[] = built.sets;

/** Files that couldn't be read. A test fails if this isn't empty. */
export const LIBRARY_PROBLEMS: readonly LibraryProblem[] = built.problems;

const byId = new Map(LIBRARY.map((entry) => [entry.id, entry]));

export function getLibraryEntry(id: string): LibrarySet | undefined {
  return byId.get(id);
}

export function getLibrarySet(id: string): AnySet | undefined {
  return byId.get(id)?.set;
}

/** The library's sets for one language and stage, grouped into modules. */
export function modulesFor(
  sets: readonly LibrarySet[],
  language: LanguageId,
  stage: StageId,
): LibraryModule[] {
  const groups = new Map<string, LibrarySet[]>();
  for (const entry of sets) {
    if (entry.language !== language || entry.stage !== stage) continue;
    const list = groups.get(entry.module) ?? [];
    list.push(entry);
    groups.set(entry.module, list);
  }
  return [...groups.entries()].map(([name, list]) => ({ name, sets: list }));
}
