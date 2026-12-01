import { memo, useMemo, useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  LANGUAGES,
  LIBRARY,
  STAGES,
  modulesFor,
  type LibrarySet,
} from "../library";
import { matchesQuery, summarise } from "../lib/summary";
import { copyLibrarySet } from "../storage/sets";

/** Which branches are open, remembered so the menu reopens where you left it. */
const OPEN_KEY = "cgamagic:library:open";

function loadOpen(): Set<string> {
  try {
    const raw = JSON.parse(localStorage.getItem(OPEN_KEY) ?? "[]");
    return new Set(Array.isArray(raw) ? raw.filter((k) => typeof k === "string") : []);
  } catch {
    return new Set();
  }
}

function saveOpen(open: Set<string>): void {
  try {
    localStorage.setItem(OPEN_KEY, JSON.stringify([...open]));
  } catch {
    // Storage full or blocked: the menu still works, it just won't remember.
  }
}

const languageName = (id: string) => LANGUAGES.find((l) => l.id === id)?.name ?? id;
const stageName = (id: string) => STAGES.find((s) => s.id === id)?.name ?? id;

/** Everything a search can match a library set on. */
function searchTexts(entry: LibrarySet): string[] {
  const set = entry.set;
  return [
    entry.title,
    entry.module,
    languageName(entry.language),
    stageName(entry.stage),
    set.kind === "match" ? `${set.leftLabel} ${set.rightLabel}` : "",
  ];
}

/**
 * The built-in library as an expanding menu: language, then stage (Year 7,
 * Year 8, Year 9, GCSE, A Level), then module, then the sets themselves.
 * While searching, every branch with a match is shown open.
 */
// Memoised so that typing in the search box (which re-renders the home
// page) only redraws the menu once the deferred search text changes.
export const LibraryBrowser = memo(function LibraryBrowser({ query }: { query: string }) {
  const [open, setOpen] = useState<Set<string>>(loadOpen);
  const searching = query.trim() !== "";

  const visible = useMemo(
    () => (searching ? LIBRARY.filter((e) => matchesQuery(query, searchTexts(e))) : LIBRARY),
    [query, searching],
  );

  function toggle(key: string) {
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      saveOpen(next);
      return next;
    });
  }

  const isOpen = (key: string) => searching || open.has(key);

  if (searching && visible.length === 0) {
    return (
      <p className="text-slate-500 text-sm bg-white rounded-xl shadow px-4 py-3">
        No library sets match "{query.trim()}".
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {LANGUAGES.map((language) => {
        const inLanguage = visible.filter((e) => e.language === language.id);
        if (searching && inLanguage.length === 0) return null;
        const languageKey = language.id;
        return (
          <div key={language.id} className="bg-white rounded-xl shadow overflow-hidden">
            <Branch
              level={0}
              label={language.name}
              count={inLanguage.length}
              expanded={isOpen(languageKey)}
              onToggle={() => toggle(languageKey)}
              disabled={searching}
            />
            {isOpen(languageKey) && (
              <div className="border-t border-slate-100 pb-2">
                {STAGES.map((stage) => {
                  const modules = modulesFor(visible, language.id, stage.id);
                  const count = modules.reduce((n, m) => n + m.sets.length, 0);
                  if (searching && count === 0) return null;
                  const stageKey = `${language.id}/${stage.id}`;
                  if (count === 0) {
                    return (
                      <div
                        key={stage.id}
                        className="pl-10 pr-4 py-2 text-slate-400 flex items-baseline gap-2"
                      >
                        <span className="w-4" />
                        <span className="font-medium">{stage.name}</span>
                        <span className="text-xs">No sets yet</span>
                      </div>
                    );
                  }
                  return (
                    <div key={stage.id}>
                      <Branch
                        level={1}
                        label={stage.name}
                        count={count}
                        expanded={isOpen(stageKey)}
                        onToggle={() => toggle(stageKey)}
                        disabled={searching}
                      />
                      {isOpen(stageKey) &&
                        modules.map((module) => {
                          const moduleKey = `${stageKey}/${module.name}`;
                          return (
                            <div key={module.name}>
                              <Branch
                                level={2}
                                label={module.name}
                                count={module.sets.length}
                                expanded={isOpen(moduleKey)}
                                onToggle={() => toggle(moduleKey)}
                                disabled={searching}
                              />
                              {isOpen(moduleKey) && (
                                <ul className="ml-[4.5rem] mr-4 mb-2 border-l-2 border-cga-100">
                                  {module.sets.map((entry) => (
                                    <SetRow key={entry.id} entry={entry} />
                                  ))}
                                </ul>
                              )}
                            </div>
                          );
                        })}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
});

const INDENT = ["pl-4", "pl-10", "pl-14"] as const;
const LABEL = ["text-lg font-bold", "font-semibold", "font-medium"] as const;

function Branch({
  level,
  label,
  count,
  expanded,
  onToggle,
  disabled,
}: {
  level: 0 | 1 | 2;
  label: ReactNode;
  count: number;
  expanded: boolean;
  onToggle: () => void;
  /** While searching the tree is held open, so the rows don't toggle. */
  disabled: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      disabled={disabled}
      aria-expanded={expanded}
      className={`w-full flex items-center gap-2 pr-4 py-2.5 text-left hover:bg-slate-50 disabled:hover:bg-transparent disabled:cursor-default ${INDENT[level]} ${
        level === 0 ? "py-3.5" : ""
      }`}
    >
      <svg
        aria-hidden
        viewBox="0 0 20 20"
        className={`w-4 h-4 shrink-0 text-slate-500 transition-transform ${expanded ? "rotate-90" : ""}`}
      >
        <path
          d="M7 4l6 6-6 6"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span className={LABEL[level]}>{label}</span>
      <span className="text-xs text-slate-400 ml-auto shrink-0">
        {count} set{count === 1 ? "" : "s"}
      </span>
    </button>
  );
}

function SetRow({ entry }: { entry: LibrarySet }) {
  const navigate = useNavigate();
  const [copying, setCopying] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);
  const printable = entry.set.kind === "match" || entry.set.kind === "grid";

  async function copyToEdit() {
    setCopying(true);
    setCopyError(null);
    try {
      const copy = await copyLibrarySet(entry.id);
      if (copy) navigate(`/edit/${copy.id}`);
    } catch (err) {
      setCopyError(
        err instanceof DOMException && err.name === "QuotaExceededError"
          ? "Couldn't save a copy: this browser's storage is full."
          : "Couldn't make a copy. Try again.",
      );
    } finally {
      setCopying(false);
    }
  }

  return (
    <li className="flex items-center justify-between gap-3 pl-4 py-2 border-b border-slate-100 last:border-b-0">
      <div className="min-w-0">
        <div className="font-medium truncate">{entry.title}</div>
        <div className="text-xs text-slate-500 truncate">{summarise(entry.set)}</div>
        {copyError && (
          <div role="alert" className="text-xs text-red-600">
            {copyError}
          </div>
        )}
      </div>
      <div className="flex gap-2 shrink-0">
        <Link
          to={`/play/${entry.id}`}
          className="rounded bg-cga-600 hover:bg-cga-700 text-white text-sm font-medium px-3 py-1.5"
        >
          Play
        </Link>
        {printable && (
          <Link
            to={`/worksheets/${entry.id}`}
            className="rounded bg-slate-100 hover:bg-slate-200 text-sm font-medium px-3 py-1.5"
          >
            Worksheets
          </Link>
        )}
        <button
          type="button"
          onClick={copyToEdit}
          disabled={copying}
          title="Add an editable copy to My sets"
          className="rounded bg-slate-100 hover:bg-slate-200 disabled:opacity-50 text-sm font-medium px-3 py-1.5"
        >
          {copying ? "Copying…" : "Copy to edit"}
        </button>
      </div>
    </li>
  );
}
