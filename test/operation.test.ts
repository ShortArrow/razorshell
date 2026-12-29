// @vitest-environment jsdom
import { describe, expect, test } from "vitest";
import { operation } from "../src/operation";

function makeInput(value: string, position: number): HTMLInputElement {
  const el = document.createElement("input");
  el.type = "text";
  el.value = value;
  el.setSelectionRange(position, position);
  return el;
}

function makeTextarea(value: string, position: number): HTMLTextAreaElement {
  const el = document.createElement("textarea");
  el.value = value;
  el.setSelectionRange(position, position);
  return el;
}

describe("single line input keeps whole-value behavior", () => {
  test("moveToTOL moves to 0", () => {
    const el = makeInput("hello world", 5);
    operation.moveToTOL(el);
    expect(el.selectionStart).toBe(0);
    expect(el.selectionEnd).toBe(0);
  });
  test("moveToEOL moves to length", () => {
    const el = makeInput("hello world", 5);
    operation.moveToEOL(el);
    expect(el.selectionStart).toBe(11);
  });
  test("deleteToEOL removes tail", () => {
    const el = makeInput("hello world", 5);
    operation.deleteToEOL(el);
    expect(el.value).toBe("hello");
    expect(el.selectionStart).toBe(5);
  });
  test("deleteToTOL removes head", () => {
    const el = makeInput("hello world", 6);
    operation.deleteToTOL(el);
    expect(el.value).toBe("world");
    expect(el.selectionStart).toBe(0);
  });
});

describe("textarea operates per line", () => {
  const text = "first line\nsecond line\nthird";

  test("moveToTOL moves to top of current line", () => {
    const el = makeTextarea(text, 15);
    operation.moveToTOL(el);
    expect(el.selectionStart).toBe(11);
  });
  test("moveToEOL moves to end of current line", () => {
    const el = makeTextarea(text, 15);
    operation.moveToEOL(el);
    expect(el.selectionStart).toBe(22);
  });
  test("deleteToEOL deletes to end of current line only", () => {
    const el = makeTextarea(text, 15);
    operation.deleteToEOL(el);
    expect(el.value).toBe("first line\nseco\nthird");
    expect(el.selectionStart).toBe(15);
  });
  test("deleteToTOL deletes to top of current line only", () => {
    const el = makeTextarea(text, 15);
    operation.deleteToTOL(el);
    expect(el.value).toBe("first line\nnd line\nthird");
    expect(el.selectionStart).toBe(11);
  });
});

describe("character motion steps over a whole character (behaviour K5)", () => {
  test("given the caret before an emoji, when Ctrl+F, then the caret lands after the emoji", () => {
    const el = makeInput("a😀b", 1);
    operation.moveToNextChar(el);
    expect(el.selectionEnd).toBe(3);
  });

  test("given the caret after an emoji, when Ctrl+B, then the caret lands before the emoji", () => {
    const el = makeInput("a😀b", 3);
    operation.moveToPreviousChar(el);
    expect(el.selectionEnd).toBe(1);
  });

  test("given the caret before a ZWJ family, when Ctrl+F, then the caret lands after the whole cluster", () => {
    const family = "👨‍👩‍👧";
    const el = makeInput(`a${family}b`, 1);
    operation.moveToNextChar(el);
    expect(el.selectionEnd).toBe(1 + family.length);
  });
});

describe("behaviour K7: given a selection, when a motion chord is pressed, then a character motion collapses to the edge it points at and a word motion moves from that edge", () => {
  function selected(value: string, start: number, end: number): HTMLInputElement {
    const input = makeInput(value, start);
    input.setSelectionRange(start, end);
    return input;
  }

  test.each([
    ["moveToPreviousChar", 4],
    ["moveToTopOfWord", 0],
    ["moveToNextChar", 7],
    ["moveToEndOfWord", 11],
  ] as const)("%s from 'bar' selected in 'foo bar baz' lands on %d", (name, expected) => {
    for (const direction of ["forward", "backward"] as const) {
      const input = selected("foo bar baz", 4, 7);
      input.setSelectionRange(4, 7, direction);
      operation[name](input);
      expect([input.selectionStart, input.selectionEnd], direction).toEqual([expected, expected]);
    }
  });

  test("a backward motion from a selection starting at 0 collapses to 0", () => {
    const input = selected("foo bar", 0, 3);
    operation.moveToPreviousChar(input);
    expect([input.selectionStart, input.selectionEnd]).toEqual([0, 0]);
  });
});
