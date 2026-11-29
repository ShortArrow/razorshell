/**
 * Every tracked text file follows the root .editorconfig.
 *
 * The files are read as git stores them in the index, not from the working
 * tree, because a Windows checkout made before `.gitattributes` existed holds
 * CRLF that is not in the repository. Binary files, as git classifies them,
 * are skipped.
 *
 * Checked: charset = utf-8 (valid UTF-8, no BOM), end_of_line = lf,
 * insert_final_newline, trim_trailing_whitespace and indent_style = space (no
 * line indented with a tab). Not checked: indent_size, because JSDoc ` * `
 * lines and aligned continuations are not multiples of it.
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";

type Properties = Record<string, string>;

interface Section {
  matches: (path: string) => boolean;
  properties: Properties;
}

/**
 * @fn globToRegExp
 * @brief Compile an EditorConfig section glob for a repository-relative path.
 * @details A glob containing `/` is anchored at the root; one without matches
 *          a file name in any directory. `*`, `**`, `?`, `[...]`, `[!...]` and
 *          `{a,b}` are supported; a numeric range `{1..3}` is refused.
 * @param string glob - The section header without its brackets
 * @return RegExp
 */
function globToRegExp(glob: string): RegExp {
  const anchored = glob.includes("/");
  const source = glob.replace(/^\//, "");
  let body = "";
  let depth = 0;
  for (let index = 0; index < source.length; index += 1) {
    const character = source[index];
    if (source.startsWith("**", index)) {
      body += ".*";
      index += 1;
    } else if (character === "*") body += "[^/]*";
    else if (character === "?") body += "[^/]";
    else if (character === "[") {
      const end = source.indexOf("]", index);
      if (end === -1) throw new Error(`unclosed [ in ${glob}`);
      const inner = source.slice(index + 1, end);
      body += `[${inner.startsWith("!") ? `^${inner.slice(1)}` : inner}]`;
      index = end;
    } else if (character === "{") {
      if (/^\{\d+\.\.\d+\}/.test(source.slice(index))) throw new Error(`numeric range in ${glob}`);
      body += "(?:";
      depth += 1;
    } else if (character === "}" && depth > 0) {
      body += ")";
      depth -= 1;
    } else if (character === "," && depth > 0) body += "|";
    else body += character.replace(/[.+^$()|\\]/g, "\\$&");
  }
  if (depth !== 0) throw new Error(`unclosed { in ${glob}`);
  return new RegExp(`${anchored ? "^" : "(?:^|/)"}${body}$`);
}

/**
 * @fn parseEditorConfig
 * @brief Read the sections of an .editorconfig in file order.
 * @param string text - The file's contents
 * @return Section[]
 */
function parseEditorConfig(text: string): Section[] {
  const sections: Section[] = [];
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (line === "" || line.startsWith("#") || line.startsWith(";")) continue;
    const header = /^\[(.+)\]$/.exec(line);
    if (header) {
      const pattern = globToRegExp(header[1]);
      sections.push({ matches: (path) => pattern.test(path), properties: {} });
      continue;
    }
    const pair = /^([^=]+)=(.*)$/.exec(line);
    const section = sections.at(-1);
    if (pair && section) section.properties[pair[1].trim().toLowerCase()] = pair[2].trim().toLowerCase();
  }
  return sections;
}

/**
 * @fn propertiesFor
 * @brief The properties in force for a path: later sections override earlier
 *        ones, and `unset` removes a property.
 */
function propertiesFor(sections: Section[], path: string): Properties {
  const properties: Properties = {};
  for (const section of sections) {
    if (!section.matches(path)) continue;
    for (const [key, value] of Object.entries(section.properties)) {
      if (value === "unset") delete properties[key];
      else properties[key] = value;
    }
  }
  return properties;
}

/**
 * @fn violations
 * @brief What a file's contents break of the properties in force for it.
 * @param Buffer contents - The file as stored
 * @param Properties properties - From propertiesFor
 * @return string[] - One description per broken property, empty when none
 */
function violations(contents: Buffer, properties: Properties): string[] {
  const found: string[] = [];
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(contents);
  } catch {
    return properties.charset === "utf-8" ? ["charset: not valid UTF-8"] : [];
  }
  if (properties.charset === "utf-8" && text.startsWith("﻿")) found.push("charset: starts with a BOM");
  if (properties.end_of_line === "lf" && text.includes("\r")) found.push("end_of_line: holds CR");
  if (properties.insert_final_newline === "true" && text !== "" && !text.endsWith("\n")) {
    found.push("insert_final_newline: no newline at the end");
  }
  const lines = text.split("\n");
  if (properties.trim_trailing_whitespace === "true") {
    const line = lines.findIndex((each) => /[ \t]+\r?$/.test(each));
    if (line !== -1) found.push(`trim_trailing_whitespace: line ${line + 1}`);
  }
  if (properties.indent_style === "space") {
    const line = lines.findIndex((each) => /^ *\t/.test(each));
    if (line !== -1) found.push(`indent_style: line ${line + 1} is indented with a tab`);
  }
  return found;
}

/** Tracked paths git classifies as text, with their contents as stored in the index. */
function trackedTextFiles(): { path: string; contents: Buffer }[] {
  const listing = execFileSync("git", ["ls-files", "--eol", "-z"], { encoding: "utf8" });
  const paths = listing
    .split("\0")
    .filter((entry) => entry !== "" && !entry.startsWith("i/-text"))
    .map((entry) => entry.slice(entry.indexOf("\t") + 1));
  const batch = execFileSync("git", ["cat-file", "--batch"], {
    input: paths.map((path) => `:${path}`).join("\n") + "\n",
    maxBuffer: 1 << 28,
  });
  const files: { path: string; contents: Buffer }[] = [];
  let offset = 0;
  for (const path of paths) {
    const headerEnd = batch.indexOf(0x0a, offset);
    const size = Number(batch.subarray(offset, headerEnd).toString().split(" ")[2]);
    files.push({ path, contents: batch.subarray(headerEnd + 1, headerEnd + 1 + size) });
    offset = headerEnd + 1 + size + 1;
  }
  return files;
}

describe("globToRegExp", () => {
  test("a glob without a slash matches the name in any directory", () => {
    expect(globToRegExp("*.ts").test("src/content.ts")).toBe(true);
    expect(globToRegExp("testtarget.html").test("deep/testtarget.html")).toBe(true);
  });

  test("a glob with a slash is anchored at the root", () => {
    expect(globToRegExp("image/*.svg").test("image/razorshell.svg")).toBe(true);
    expect(globToRegExp("image/*.svg").test("src/image/a.svg")).toBe(false);
  });

  test("one star stays inside a directory, two cross directories", () => {
    expect(globToRegExp("dist/*").test("dist/a/b.js")).toBe(false);
    expect(globToRegExp("dist/**").test("dist/a/b.js")).toBe(true);
  });

  test("braces list alternatives", () => {
    const pattern = globToRegExp("{pnpm-lock.yaml,public/vite.svg}");
    expect(pattern.test("pnpm-lock.yaml")).toBe(true);
    expect(pattern.test("public/vite.svg")).toBe(true);
    expect(pattern.test("public/other.svg")).toBe(false);
  });

  test("a dot is literal", () => {
    expect(globToRegExp("*.ts").test("src/contentxts")).toBe(false);
  });

  test("a numeric range is refused rather than read literally", () => {
    expect(() => globToRegExp("{1..3}.txt")).toThrow();
  });
});

describe("propertiesFor", () => {
  const sections = parseEditorConfig(
    ["root = true", "[*]", "indent_size = 2", "charset = utf-8", "[*.svg]", "indent_size = unset"].join("\n"),
  );

  test("a later section's unset removes the property", () => {
    expect(propertiesFor(sections, "a.svg")).toEqual({ charset: "utf-8" });
  });

  test("a path no later section matches keeps the first section's properties", () => {
    expect(propertiesFor(sections, "a.ts")).toEqual({ indent_size: "2", charset: "utf-8" });
  });
});

describe("violations", () => {
  const all = {
    charset: "utf-8",
    end_of_line: "lf",
    insert_final_newline: "true",
    trim_trailing_whitespace: "true",
    indent_style: "space",
  };

  test("a conforming file breaks nothing", () => {
    expect(violations(Buffer.from("a\n  b\n"), all)).toEqual([]);
  });

  test("each broken property is named", () => {
    expect(violations(Buffer.from("﻿a \r\n\tb"), all)).toEqual([
      "charset: starts with a BOM",
      "end_of_line: holds CR",
      "insert_final_newline: no newline at the end",
      "trim_trailing_whitespace: line 1",
      "indent_style: line 2 is indented with a tab",
    ]);
  });

  test("bytes that are not UTF-8 break the charset", () => {
    expect(violations(Buffer.from([0xff, 0x0a]), all)).toEqual(["charset: not valid UTF-8"]);
  });

  test("an unset property is not checked", () => {
    expect(violations(Buffer.from("a "), {})).toEqual([]);
  });
});

describe("the tracked files", () => {
  test("follow the root .editorconfig", () => {
    const sections = parseEditorConfig(readFileSync(".editorconfig", "utf8"));
    const broken = trackedTextFiles().flatMap(({ path, contents }) =>
      violations(contents, propertiesFor(sections, path)).map((violation) => `${path}: ${violation}`),
    );
    expect(broken).toEqual([]);
  });
});
