// @vitest-environment jsdom
/**
 * The drift gate for `docs/behaviour.md`.
 *
 * The table states what each user action should do and which test pins it.
 * This test ties the table to the code so neither can move alone:
 *
 * - every pin in the Pinned column, a backticked repo path optionally
 *   followed by `: <text>`, names a file that exists and, when text is given,
 *   a file that contains that text, so renaming or removing a pinned test
 *   fails here;
 * - a row whose Today reads yes has at least one pin, and a row without pins
 *   does not read yes;
 * - every command the keymap and the browser-managed chords register appears
 *   in the table, by its default chord or, for an unassigned command, by its
 *   label, and every chord the table writes is one of those defaults;
 * - row ids are unique.
 *
 * What it cannot tie: that a row's Then is what the pinned test asserts. A
 * pin proves only that the named test exists.
 */
import { describe, expect, test } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { browserChords } from "../src/browserchords";
import { defaultKeymap } from "../src/keymap";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const table = fs.readFileSync(path.join(repoRoot, "docs/behaviour.md"), "utf8");

interface Row {
  id: string;
  cells: string[];
  pinned: string;
  today: string;
}

/** Splits a Markdown table row on unescaped pipes and drops the escapes. */
function splitCells(line: string): string[] {
  return line
    .trim()
    .replace(/^\||\|$/g, "")
    .split(/(?<!\\)\|/)
    .map((cell) => cell.trim().replace(/\\\|/g, "|").replace(/\\\\/g, "\\"));
}

const rows: Row[] = table
  .split("\n")
  .filter((line) => /^\|\s*[A-Z]\d+\s*\|/.test(line))
  .map((line) => {
    const cells = splitCells(line);
    return { id: cells[0], cells, pinned: cells[4], today: cells[5] };
  });

/** `path` or `path: text` inside backticks. */
function pins(pinned: string): { file: string; text?: string }[] {
  return [...pinned.matchAll(/`([^`]+)`/g)].map(([, pin]) => {
    const at = pin.indexOf(": ");
    return at < 0 ? { file: pin } : { file: pin.slice(0, at), text: pin.slice(at + 2) };
  });
}

function chordName(chord: { ctrl?: boolean; alt?: boolean; key: string }): string {
  const key = chord.key.length === 1 ? chord.key.toUpperCase() : chord.key;
  return `${chord.ctrl === true ? "Ctrl+" : ""}${chord.alt === true ? "Alt+" : ""}${key}`;
}

const chordPattern = /\b(?:Ctrl|Alt)\+(?:Backspace|\\|[^\s,;.)]|[.,;)](?=[\s|]))/g;

describe("docs/behaviour.md stays tied to the code", () => {
  test("the table has rows", () => {
    expect(rows.length).toBeGreaterThan(0);
  });

  test("row ids are unique", () => {
    const ids = rows.map((row) => row.id);
    expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([]);
  });

  test("every pin names an existing file, and its text when given", () => {
    const broken: string[] = [];
    for (const row of rows) {
      for (const pin of pins(row.pinned)) {
        const file = path.join(repoRoot, pin.file);
        if (!fs.existsSync(file)) broken.push(`${row.id}: ${pin.file} does not exist`);
        else if (pin.text !== undefined && !fs.readFileSync(file, "utf8").includes(pin.text))
          broken.push(`${row.id}: ${pin.file} has no "${pin.text}"`);
      }
    }
    expect(broken).toEqual([]);
  });

  test("a row reading yes has a pin, and a row without pins does not read yes", () => {
    const wrong = rows
      .filter((row) => /^yes\b/.test(row.today) && pins(row.pinned).length === 0)
      .map((row) => row.id);
    expect(wrong).toEqual([]);
  });

  test("every registered command appears in the table", () => {
    const written = rows.flatMap((row) => row.cells.slice(1, 4)).join("\n");
    const names = [
      ...defaultKeymap.map((entry) => ({
        id: entry.id ?? entry.label,
        name: entry.unassigned === true ? entry.label : chordName(entry),
      })),
      ...browserChords.map((chord) => ({ id: chord.command, name: chordName(chord.chord) })),
    ];
    const missing = names
      .filter(({ name }) => !written.toLowerCase().includes(name.toLowerCase()))
      .map(({ id, name }) => `${id} (${name})`);
    expect(missing).toEqual([]);
  });

  test("every chord the table writes is a default binding", () => {
    const defaults = new Set([
      ...defaultKeymap.filter((entry) => entry.unassigned !== true).map(chordName),
      ...browserChords.map((chord) => chordName(chord.chord)),
    ]);
    const unknown = rows.flatMap((row) =>
      row.cells
        .slice(1, 4)
        .flatMap((cell) => cell.match(chordPattern) ?? [])
        .filter((chord) => !defaults.has(chord))
        .map((chord) => `${row.id}: ${chord}`),
    );
    expect(unknown).toEqual([]);
  });
});
