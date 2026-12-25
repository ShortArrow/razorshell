/**
 * Git reads a file holding a NUL byte as binary: its diff shows only
 * "Bin a -> b bytes", blame and review see nothing, and ripgrep skips it. A
 * NUL a string needs is written as the `\0` escape instead.
 */
import { describe, expect, test } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const textExtensions = new Set([".ts", ".tsx", ".json", ".css", ".html", ".svg", ".md"]);

function textFiles(directory: string): string[] {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) return textFiles(full);
    return textExtensions.has(path.extname(entry.name)) ? [full] : [];
  });
}

describe("source files are text", () => {
  test("no text file under src/ or test/ holds a NUL byte", () => {
    const withNul = ["src", "test"]
      .flatMap((directory) => textFiles(path.join(root, directory)))
      .filter((file) => fs.readFileSync(file).includes(0))
      .map((file) => path.relative(root, file).replaceAll("\\", "/"));
    expect(withNul).toEqual([]);
  });
});
