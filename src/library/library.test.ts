import { describe, expect, it } from "vitest";
import {
  buildLibrary,
  displayName,
  getLibrarySet,
  isLibraryId,
  LIBRARY,
  LIBRARY_PROBLEMS,
  libraryIdFor,
  libraryMediaUrl,
  modulesFor,
  setDisplayTitle,
} from "./index";

const matchSet = (title: string, pairs: [string, string][] = [["un", "one"]]) => ({
  set: {
    id: "x",
    kind: "match",
    template: "text-match",
    title,
    leftLabel: "French",
    rightLabel: "English",
    leftKind: "text",
    rightKind: "text",
    pairs: pairs.map(([l, r], i) => ({
      id: String(i),
      left: { kind: "text", text: l },
      right: { kind: "text", text: r },
    })),
    createdAt: 0,
    updatedAt: 0,
  },
  media: {},
});

describe("the real library", () => {
  it("reads every file without a problem", () => {
    // A file dropped in the wrong folder, or that isn't an export, fails here
    // with its path and the reason, before it can reach a classroom.
    expect(LIBRARY_PROBLEMS).toEqual([]);
  });

  it("has the built-in sets, all playable by id", () => {
    expect(LIBRARY.length).toBeGreaterThanOrEqual(12);
    for (const entry of LIBRARY) {
      expect(isLibraryId(entry.id)).toBe(true);
      expect(entry.id).not.toMatch(/[/\s?#%]/);
      expect(getLibrarySet(entry.id)?.id).toBe(entry.id);
    }
    expect(new Set(LIBRARY.map((e) => e.id)).size).toBe(LIBRARY.length);
  });
});

describe("buildLibrary", () => {
  it("files sets by language, stage and module, in natural order", () => {
    const { sets, problems } = buildLibrary({
      "spanish/gcse/10 Module 10 - Final/1 B.json": matchSet("Spanish GCSE Module 10: B"),
      "spanish/gcse/2 Module 2 - Mi vida/10 Later.json": matchSet("Spanish GCSE Module 2: Later"),
      "spanish/gcse/2 Module 2 - Mi vida/2 Earlier.json": matchSet("Spanish GCSE Module 2: earlier"),
      "french/year-7/Module 1/Set.json": matchSet("No colon here"),
    });
    expect(problems).toEqual([]);
    const modules = modulesFor(sets, "spanish", "gcse");
    expect(modules.map((m) => m.name)).toEqual(["Module 2 - Mi vida", "Module 10 - Final"]);
    expect(modules[0].sets.map((s) => s.title)).toEqual(["Earlier", "Later", "All vocab"]);
    expect(sets.find((s) => s.language === "french")?.title).toBe("No colon here");
  });

  it("numbers each set's pairs, so the files needn't store IDs", () => {
    const file = matchSet("Spanish GCSE Module 1: A", [["uno", "one"], ["dos", "two"]]);
    const { sets } = buildLibrary({ "spanish/gcse/Module 1/A.json": file });
    const set = sets[0].set;
    expect(set.kind === "match" && set.pairs.map((p) => p.id)).toEqual([
      `${sets[0].id}:0`,
      `${sets[0].id}:1`,
    ]);
  });

  it("adds an All vocab set to modules with more than one set, without repeats", () => {
    const { sets } = buildLibrary({
      "spanish/year-8/01 Module 1/1 A.json": matchSet("A", [["uno", "one"], ["dos", "two"]]),
      "spanish/year-8/01 Module 1/2 B.json": matchSet("B", [["Dos", "two"], ["tres", "three"]]),
      "spanish/year-8/02 Module 2/1 Only.json": matchSet("Only", [["cuatro", "four"]]),
    });
    expect(sets.map((s) => s.title)).toEqual(["A", "B", "All vocab", "Only"]);
    const all = sets[2];
    expect(all.id).toBe("lib.spanish.year-8.01-module-1.99-all-vocab");
    expect(all.set.kind === "match" && all.set.pairs.map((p) => p.left.kind === "text" && p.left.text)).toEqual([
      "uno",
      "dos",
      "tres",
    ]);
    expect(all.set.kind === "match" && new Set(all.set.pairs.map((p) => p.id)).size).toBe(3);
  });

  it("keeps a module's own all-vocab file instead of building one", () => {
    const { sets } = buildLibrary({
      "spanish/year-8/01 Module 1/1 A.json": matchSet("A", [["uno", "one"]]),
      "spanish/year-8/01 Module 1/2 B.json": matchSet("B", [["dos", "two"]]),
      "spanish/year-8/01 Module 1/99 All vocab.json": matchSet("Mine", [["cien", "hundred"]]),
    });
    expect(sets.map((s) => s.title)).toEqual(["A", "B", "Mine"]);
  });

  it("explains every file it can't use", () => {
    const { sets, problems } = buildLibrary({
      "german/gcse/Module 1/Set.json": matchSet("A"),
      "spanish/year-11/Module 1/Set.json": matchSet("A"),
      "spanish/gcse/Set.json": matchSet("A"),
      "spanish/gcse/Module 1/Empty.json": matchSet("A", []),
      "spanish/gcse/Module 1/Not a set.json": { hello: "world" },
      "spanish/gcse/Module 1/Dialogue.json": { set: { kind: "dialogue", lines: [] } },
      "spanish/gcse/Module 1/Café.json": matchSet("A"),
      "spanish/gcse/Module 1/Cafe.json": matchSet("B"),
    });
    // "Café" and "Cafe" would share a URL, so only one of the two is kept.
    expect(sets).toHaveLength(1);
    const flagged = problems.map((p) => p.path);
    expect(flagged).toHaveLength(7);
    for (const path of [
      "german/gcse/Module 1/Set.json",
      "spanish/year-11/Module 1/Set.json",
      "spanish/gcse/Set.json",
      "spanish/gcse/Module 1/Empty.json",
      "spanish/gcse/Module 1/Not a set.json",
      "spanish/gcse/Module 1/Dialogue.json",
    ]) {
      expect(flagged).toContain(path);
    }
    expect(problems.every((p) => p.reason.length > 0)).toBe(true);
  });

  it("keeps a set's pictures and sounds with it", () => {
    const file = matchSet("Pics");
    file.set.pairs[0].left = { kind: "image", mediaId: "m1" } as never;
    const { sets } = buildLibrary({
      "italian/year-8/Module 1/Pics.json": { ...file, media: { m1: "data:image/png;base64,AAAA" } },
    });
    const pair = sets[0].set.kind === "match" ? sets[0].set.pairs[0] : undefined;
    const side = pair?.left;
    expect(side?.kind).toBe("image");
    if (side?.kind === "image") {
      expect(side.mediaId).not.toBe("m1");
      expect(libraryMediaUrl(side.mediaId)).toBe("data:image/png;base64,AAAA");
    }
  });
});

describe("search", () => {
  it("ignores accents and reads & as and", async () => {
    const { matchesQuery } = await import("../lib/summary");
    expect(matchesQuery("family and routine", ["Free Time, Family & Routine"])).toBe(true);
    expect(matchesQuery("evolucion", ["La evolución"])).toBe(true);
    expect(matchesQuery("year 9 italian", ["Free Time", "Italian", "Year 9"])).toBe(true);
    expect(matchesQuery("year 8", ["Year 9"])).toBe(false);
  });
});

describe("names", () => {
  it("drops order numbers from folder names", () => {
    expect(displayName("02 Module 2 - Mi vida")).toBe("Module 2 - Mi vida");
    expect(displayName("1.1 Diversidad")).toBe("1.1 Diversidad");
    expect(displayName("Example sets")).toBe("Example sets");
  });

  it("shows only the part of a title after the context", () => {
    expect(setDisplayTitle("Spanish GCSE Module 6: all vocab", "f")).toBe("All vocab");
    expect(setDisplayTitle("Los trabajos", "f")).toBe("Los trabajos");
    expect(setDisplayTitle("", "From file")).toBe("From file");
  });

  it("makes URL-safe ids from paths", () => {
    expect(libraryIdFor("spanish/a-level/Unit 1 - La evolución/1.2 ¿Vivir juntos?.json")).toBe(
      "lib.spanish.a-level.unit-1-la-evolucion.1-2-vivir-juntos",
    );
  });
});
