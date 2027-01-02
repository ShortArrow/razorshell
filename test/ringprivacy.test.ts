/**
 * The README promises that the kill ring is separate from the clipboard and is
 * never written to storage. Both are stubbed here with spies, so a kill or a yank
 * that reached either would be seen even though jsdom has neither.
 */
// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { operation } from "../src/operation";
import { clearRing } from "../src/killring";

function makeInput(value: string, caret: number): HTMLInputElement {
  const el = document.createElement("input");
  el.type = "text";
  el.value = value;
  document.body.append(el);
  el.focus();
  el.setSelectionRange(caret, caret);
  return el;
}

const clipboardWrite = vi.fn(() => Promise.resolve());
const storageSet = vi.fn(() => Promise.resolve());
const pageStorageSet = vi.fn();

beforeEach(() => {
  clearRing();
  clipboardWrite.mockClear();
  storageSet.mockClear();
  pageStorageSet.mockClear();
  const pageArea = { setItem: pageStorageSet, getItem: vi.fn(() => null), removeItem: vi.fn(), clear: vi.fn() };
  vi.stubGlobal("localStorage", pageArea);
  vi.stubGlobal("sessionStorage", pageArea);
  vi.stubGlobal("navigator", {
    ...navigator,
    clipboard: { writeText: clipboardWrite, write: clipboardWrite },
  });
  const area = { set: storageSet, get: vi.fn(() => Promise.resolve({})) };
  vi.stubGlobal("chrome", { storage: { local: area, sync: area, session: area } });
});

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

function killEveryWay(): void {
  operation.deleteToEOL(makeInput("hello world", 6));
  operation.deleteToTOL(makeInput("hello world", 6));
  operation.killWord(makeInput("hello world", 0));
  operation.backwardKillWord(makeInput("hello world", 11));
  operation.killWholeField(makeInput("hello world", 3));
  const chained = makeInput("one two three", 13);
  operation.backwardKillWord(chained);
  operation.backwardKillWord(chained);
  const field = makeInput("", 0);
  operation.yank(field);
  const yanked = field.value;
  operation.yankPop(field);
  expect(yanked).not.toBe("");
  expect(field.value).not.toBe(yanked);
}

describe("the kill ring keeps to itself @C1.15", () => {
  test("no kill or yank writes to the clipboard", () => {
    killEveryWay();
    expect(clipboardWrite).not.toHaveBeenCalled();
  });

  test("no kill or yank writes to extension storage", () => {
    killEveryWay();
    expect(storageSet).not.toHaveBeenCalled();
  
  });

  test("no kill or yank writes to the page's own storage", () => {
    killEveryWay();
    expect(pageStorageSet).not.toHaveBeenCalled();
  });
});
