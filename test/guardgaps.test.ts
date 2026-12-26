// @vitest-environment jsdom
/**
 * Guards no other unit test reached: each case here was written against a
 * mutant of the guard that the rest of the suite let through.
 */
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { canYank, canYankPopField, Keymap, operation } from "../src/operation";
import { dispatchKey } from "../src/keyhandling";
import { applyKillRegion } from "../src/killregion";
import { clearRing, noteForeignCommand, ringSnapshot } from "../src/killring";
import { applyYank, clearYankRecord } from "../src/yank";

function makeInput(value: string, position: number): HTMLInputElement {
  const el = document.createElement("input");
  el.type = "text";
  el.value = value;
  el.setSelectionRange(position, position);
  return el;
}

function stubExecCommand(result: boolean) {
  const execCommand = vi.fn(() => result);
  Object.defineProperty(document, "execCommand", { value: execCommand, configurable: true });
  return execCommand;
}

beforeEach(() => {
  clearRing();
  clearYankRecord();
});

afterEach(() => {
  Reflect.deleteProperty(document, "execCommand");
});

describe("a binding with no ring role breaks the kill chain", () => {
  test("two kills at one caret around a foreign binding stay two entries", () => {
    const foreign = vi.fn();
    const keymap: Keymap[] = [
      { id: "kill", label: "kill", operation: operation.killWord, ctrl: true, key: "k", ringRole: "kill" },
      { id: "other", label: "other", operation: foreign, ctrl: true, key: "o" },
    ];
    const input = makeInput("aa bb", 0);
    for (const key of ["k", "o", "k"]) {
      dispatchKey(new KeyboardEvent("keydown", { key, ctrlKey: true, cancelable: true }), input, keymap);
    }
    expect(foreign).toHaveBeenCalledTimes(1);
    expect(ringSnapshot()).toEqual([" bb", "aa"]);
  });
});

/** An email input reports no selection, and setting one throws. */
describe("a field with no selection is left alone", () => {
  const commands = [
    "moveToTOL", "moveToEOL", "deleteToEOL", "deleteToTOL", "killWord", "backwardKillWord",
    "deleteChar", "backwardDeleteChar", "deleteHorizontalSpace", "moveToNextChar",
    "moveToPreviousChar", "moveToEndOfWord", "moveToTopOfWord", "upcaseWord",
  ] as const;
  test.each(commands)("%s does nothing and does not throw", (name) => {
    const el = document.createElement("input");
    el.type = "email";
    el.value = "a b@example.com";
    expect(el.selectionStart).toBeNull();
    expect(() => operation[name](el)).not.toThrow();
    expect(el.value).toBe("a b@example.com");
  });
});

describe("accept-line on an input outside any form", () => {
  test("does nothing and does not throw", () => {
    const el = makeInput("text", 4);
    expect(() => operation.acceptLine(el)).not.toThrow();
    expect(el.value).toBe("text");
  });
});

describe("yank-pop through the operation", () => {
  test("replaces the yanked text with the next-older entry", () => {
    const el = makeInput("one two", 7);
    operation.backwardKillWord(el);
    operation.moveToTOL(el);
    operation.killWord(el);
    expect(el.value).toBe(" ");
    operation.yank(el);
    expect(el.value).toBe("one ");
    operation.yankPop(el);
    expect(el.value).toBe("two ");
  });

  test("after a foreign command the pop changes nothing", () => {
    const el = makeInput("one two", 7);
    operation.backwardKillWord(el);
    operation.moveToTOL(el);
    operation.killWord(el);
    operation.yank(el);
    noteForeignCommand();
    operation.yankPop(el);
    expect(el.value).toBe("one ");
  });
});

describe("the yank predicates refuse what they cannot edit", () => {
  test("canYank refuses a read-only input even with a full ring", () => {
    const el = makeInput("word", 4);
    operation.backwardKillWord(el);
    el.readOnly = true;
    expect(canYank(el)).toBe(false);
  });

  test("canYankPopField refuses an element that is not a text field", () => {
    expect(canYankPopField(document.createElement("div"))).toBe(false);
  });
});

describe("the engine path is used when the engine performs the edit", () => {
  test("undo asks the engine for undo", () => {
    const execCommand = stubExecCommand(true);
    operation.undo(makeInput("x", 1));
    expect(execCommand).toHaveBeenCalledWith("undo");
  });

  test("a yank the engine performed is not spliced in a second time", () => {
    const execCommand = stubExecCommand(true);
    const el = makeInput("ab", 1);
    applyYank(el, "X");
    expect(execCommand).toHaveBeenCalledWith("insertText", false, "X");
    expect(el.value).toBe("ab");
  });

  test("an empty region never reaches the engine's delete", () => {
    const execCommand = stubExecCommand(true);
    applyKillRegion(makeInput("ab", 1), { start: 1, end: 1 });
    expect(execCommand).not.toHaveBeenCalled();
  });
});
