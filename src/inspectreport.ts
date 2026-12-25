/**
 * @file inspectreport.ts
 * @brief Turns the page hook's report on a field into the inspector's toast
 *        lines: the chords the page was seen cancelling, the chords its
 *        listeners' sources suggest, and how many listeners could not be read.
 *        No DOM and no chrome API beyond the message lookup.
 */

import { analyzeHandlerSource } from "./handleranalysis";
import { keyChord } from "./keychord";
import { Chord, sameChord } from "./keymapmerge";
import { getMessage } from "./languages";
import { Keymap } from "./operation";

/** What the page hook reports for one target, as carried in the result event. */
export interface InspectReport {
  sources: string[];
  observed: Chord[];
}

/** The report of a page with no hook, or one whose answer could not be read. */
export const emptyReport: InspectReport = { sources: [], observed: [] };

function isChord(value: unknown): value is Chord {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    typeof (value as { key?: unknown }).key === "string"
  );
}

function elements<T>(value: unknown, keep: (element: unknown) => element is T): T[] {
  return Array.isArray(value) ? value.filter(keep) : [];
}

/**
 * @fn parseReport
 * @brief Read the result event's detail, a JSON string, as a report.
 * @details Any page script can dispatch the result event, so an element of the
 *          wrong type is dropped rather than trusted: a source must be a string
 *          and an observed chord an object with a string key.
 * @param unknown detail - The detail as the page delivered it
 * @return InspectReport - The empty report when the detail is not JSON text
 */
export function parseReport(detail: unknown): InspectReport {
  if (typeof detail !== "string") return emptyReport;
  try {
    const parsed = JSON.parse(detail) as { sources?: unknown; observed?: unknown } | null;
    return {
      sources: elements(parsed?.sources, (element): element is string => typeof element === "string"),
      observed: elements(parsed?.observed, isChord),
    };
  } catch {
    return emptyReport;
  }
}

function chordLabel(entry: Keymap): string {
  return keyChord({
    key: entry.key,
    ctrlKey: entry.ctrl === true,
    altKey: entry.alt === true,
    shiftKey: entry.shift === true,
  }).join("+");
}

function entryChord(entry: Keymap): Chord {
  return { key: entry.key, ctrl: entry.ctrl === true, alt: entry.alt === true, shift: entry.shift === true };
}

function entryLine(entry: Keymap): string {
  return `${chordLabel(entry)} — ${entry.label}`;
}

function observedConflicts(observed: Chord[], keymap: Keymap[]): Keymap[] {
  return keymap.filter((entry) => observed.some((chord) => sameChord(chord, entryChord(entry))));
}

interface StaticAnalysis {
  conflicts: Keymap[];
  unknown: number;
}

function chordKey(chord: Chord): string {
  return `${chord.key} ${chord.ctrl === true} ${chord.alt === true} ${chord.shift === true}`;
}

function analyzeSources(sources: string[], keymap: Keymap[]): StaticAnalysis {
  const chords = keymap.map(entryChord);
  const hits = new Set<string>();
  let unknown = 0;
  for (const source of sources) {
    const found = analyzeHandlerSource(source, chords);
    if (found.length === 0) {
      unknown += 1;
      continue;
    }
    for (const chord of found) hits.add(chordKey(chord));
  }
  return {
    conflicts: keymap.filter((entry) => hits.has(chordKey(entryChord(entry)))),
    unknown,
  };
}

/**
 * @fn reportLines
 * @brief The toast lines for a report against the bound keymap.
 * @param InspectReport report - What the page hook reported
 * @param Keymap[] keymap - The bound entries to look for
 * @return string[] - A titled group for observed and for suspected conflicts,
 *         then the count of unread listeners; empty when there is nothing to say
 */
export function reportLines(report: InspectReport, keymap: Keymap[]): string[] {
  const confirmed = observedConflicts(report.observed, keymap);
  const { conflicts, unknown } = analyzeSources(report.sources, keymap);
  const lines: string[] = [];
  if (confirmed.length > 0) {
    lines.push(getMessage("inspect_observed_title")());
    for (const entry of confirmed) lines.push(entryLine(entry));
  }
  if (conflicts.length > 0) {
    lines.push(getMessage("inspect_static_title")());
    for (const entry of conflicts) lines.push(entryLine(entry));
  }
  if (unknown > 0) lines.push(`${getMessage("inspect_unknown_listeners")()}${unknown}`);
  return lines;
}
