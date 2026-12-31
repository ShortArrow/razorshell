// @vitest-environment jsdom
/**
 * The drift gate for `docs/behaviour.md`.
 *
 * It runs these checks:
 *
 * - "the table has rows";
 * - "every table row has an id and exactly six cells";
 * - "every line of a table below its header and separator is a row";
 * - "row ids are unique";
 * - "every pin names an existing file in a pin root, and its text when
 *   given";
 * - "a row reading yes has a pin, and a row without pins does not read
 *   yes";
 * - "every row names a test";
 * - "a pin that names a row by its tag names its own row";
 * - "every test tagged with a row is pinned by that row";
 * - "every registered command appears in the table";
 * - "every chord the table writes is a default binding".
 *
 * A pin names a file in one of these roots: top-level `test/*.test.ts`,
 * any `*.spec.ts` under `tests/`, or top-level `src/ui/*.stories.tsx`, optionally
 * with text the file must contain. Every row pins at least one test; a
 * yes row has a pin. A pin whose text contains `behaviour <id>` names its
 * own row, and its file contains that exact tag. Per file, a row that
 * pins the file, with any text or none, satisfies every tag in it that names that row. The
 * gate file itself is not scanned. Every registered command appears in
 * Given, When or Then by substring matching on its default chord, or by
 * its label when unassigned.
 *
 * The chord check extracts whole chords and tests exact membership among
 * defaults. It only checks chords in Given, When, Then or Today when they
 * are followed by whitespace, `|`, comma, semicolon, `)`, a
 * sentence-ending period, or cell end, and their key does not start with
 * a digit. Chords written otherwise, such as in backticks, before a
 * colon, or `Ctrl+1`, are not checked.
 *
 * What it cannot tie: a pin or tag does not prove that the test asserts
 * the row's Then. A whole-file pin survives removal of the test that
 * mattered. Tagged files outside the pin roots are not scanned.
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

/** A test names the row it pins as `behaviour <id>`. */
const rowTag = /\bbehaviour ([A-Z]\d+)\b/g;

/** Every test or story file that names a row, with the rows it names. */
function taggedFiles(): { file: string; ids: string[] }[] {
  const walk = (dir: string): string[] =>
    fs.readdirSync(path.join(repoRoot, dir), { withFileTypes: true }).flatMap((entry) => {
      const rel = `${dir}/${entry.name}`;
      return entry.isDirectory() ? walk(rel) : [rel];
    });
  return ["test", "tests", "src/ui"]
    .flatMap(walk)
    .filter((file) => file !== "test/behaviour.test.ts" && pinRoots.some((root) => root.test(file)))
    .map((file) => ({ file, ids: tagsIn(file) }))
    .filter(({ ids }) => ids.length > 0);
}

/** The row ids a file names as whole `behaviour <id>` tags; none when the file is missing. */
function tagsIn(file: string): string[] {
  const full = path.join(repoRoot, file);
  if (!fs.existsSync(full) || !fs.statSync(full).isFile()) return [];
  return [...new Set([...fs.readFileSync(full, "utf8").matchAll(rowTag)].map(([, id]) => id))];
}

const pinRoots = [/^test\/[^/]+\.test\.ts$/, /^tests\/.+\.spec\.ts$/, /^src\/ui\/[^/]+\.stories\.tsx$/];

describe("docs/behaviour.md stays tied to the code", () => {
  test("the table has rows", () => {
    expect(rows.length).toBeGreaterThan(0);
  });

  test("every table row has an id and exactly six cells", () => {
    const malformed = rows
      .filter((row) => !/^[A-Z]\d+$/.test(row.id) || row.cells.length !== 6)
      .map((row) => row.cells.join(" | "));
    expect(malformed).toEqual([]);
  });

  test("every line of a table below its header and separator is a row", () => {
    const blocks = table.split(/\n\s*\n/).map((block) => block.split("\n")).filter((lines) => lines.some((line) => line.trimStart().startsWith("|")));
    const stray = blocks.flatMap((lines) => {
      const [header, separator, ...body] = lines;
      const shape = /^\| # \| Given \| When \| Then \| Pinned \| Today \|$/.test(header) && /^\|(?:---\|){6}$/.test(separator) ? [] : [header];
      return [...shape, ...body.filter((line) => !/^\| [A-Z]\d+ \|/.test(line) || !rowLines.includes(line))];
    });
    expect(stray).toEqual([]);
  });

  test("row ids are unique", () => {
    const ids = rows.map((row) => row.id);
    expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([]);
  });

  test("every pin names an existing file in a pin root, and its text when given", () => {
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

  test("every row names a test", () => {
    expect(rows.filter((row) => pins(row.pinned).length === 0).map((row) => row.id)).toEqual([]);
  });

  test("a pin that names a row by its tag names its own row", () => {
    const wrong = rows.flatMap((row) =>
      pins(row.pinned)
        .flatMap((pin) => [...(pin.text ?? "").matchAll(rowTag)].map(([, id]) => ({ pin, id })))
        .filter(({ pin, id }) => id !== row.id || tagsIn(pin.file).every((tag) => tag !== id))
        .map(({ pin, id }) => `${row.id}: ${pin.file} pins behaviour ${id}`),
    );
    expect(wrong).toEqual([]);
  });

  test("every test tagged with a row is pinned by that row", () => {
    const pinnedFiles = new Map(rows.map((row) => [row.id, new Set(pins(row.pinned).map((pin) => pin.file))]));
    const unpinned = taggedFiles().flatMap(({ file, ids }) =>
      ids.filter((id) => pinnedFiles.get(id)?.has(file) !== true).map((id) => `${file}: behaviour ${id}`),
    );
    expect(unpinned).toEqual([]);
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
