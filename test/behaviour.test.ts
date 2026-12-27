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
 * pin proves only that the named file, or text in it, exists; a whole-file
 * pin survives the removal of the one test that mattered. An unassigned
 * command is found by its label anywhere in the rows, so a row that only
 * mentions it in passing counts as covering it.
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

/** Every table line but the header and separator rows. */
const rowLines = table
  .split("\n")
  .filter((line) => line.trimStart().startsWith("|"))
  .filter((line) => !/^\|\s*#\s*\|/.test(line) && !/^\|[\s|:-]+\|$/.test(line.trim()));

const rows: Row[] = rowLines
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

const modifierOrder = ["Ctrl", "Alt", "Shift", "Meta"];

function chordName(chord: { ctrl?: boolean; alt?: boolean; shift?: boolean; meta?: boolean; key: string }): string {
  const key = chord.key.length === 1 ? chord.key.toUpperCase() : chord.key;
  const held = [chord.ctrl, chord.alt, chord.shift, chord.meta];
  return [...modifierOrder.filter((_, i) => held[i] === true), key].join("+");
}

/** Any modifier chord written in prose, whole, in any case or modifier order. */
const chordPattern = /(?<![\w+])(?:(?:ctrl|alt|shift|meta|cmd|control|option)\+)+(?:[a-z][a-z0-9]*|[^\sa-z0-9])(?=[\s|,;)]|\.(?:\s|$)|$)/gi;

/** A written chord in the form `chordName` produces. */
function normalizeChord(written: string): string {
  const parts = written.split(/\+(?=.)/);
  const key = parts.pop() as string;
  const modifiers = parts.map((part) => part[0].toUpperCase() + part.slice(1).toLowerCase());
  const ordered = modifierOrder.filter((modifier) => modifiers.includes(modifier));
  const unknown = modifiers.filter((modifier) => !modifierOrder.includes(modifier));
  return [...ordered, ...unknown, key.length === 1 ? key.toUpperCase() : key].join("+");
}

const pinRoots = [/^test\/[^/]+\.test\.ts$/, /^tests\/.+\.spec\.ts$/, /^src\/ui\/[^/]+\.stories\.tsx$/];

describe("docs/behaviour.md stays tied to the code", () => {
  test("the table has rows", () => {
    expect(rows.length).toBeGreaterThan(0);
  });

  test("every table row has an id and six cells", () => {
    const malformed = rows
      .filter((row) => !/^[A-Z]\d+$/.test(row.id) || row.cells.length !== 6)
      .map((row) => row.cells.join(" | "));
    expect(malformed).toEqual([]);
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
        if (!pinRoots.some((root) => root.test(pin.file))) broken.push(`${row.id}: ${pin.file} is not a test or story file`);
        else if (!fs.existsSync(file) || !fs.statSync(file).isFile()) broken.push(`${row.id}: ${pin.file} does not exist`);
        else if (pin.text !== undefined && !fs.readFileSync(file, "utf8").includes(pin.text))
          broken.push(`${row.id}: ${pin.file} has no "${pin.text}"`);
      }
    }
    expect(broken).toEqual([]);
  });

  test("a row reading yes has a pin, and a row without pins does not read yes", () => {
    const wrong = rows
      .filter((row) => /^yes\b/i.test(row.today) && pins(row.pinned).length === 0)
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
      [...row.cells.slice(1, 4), row.today]
        .flatMap((cell) => cell.match(chordPattern) ?? [])
        .filter((chord) => !defaults.has(normalizeChord(chord)))
        .map((chord) => `${row.id}: ${chord}`),
    );
    expect(unknown).toEqual([]);
  });
});
