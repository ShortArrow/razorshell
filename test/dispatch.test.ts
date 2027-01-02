// @vitest-environment jsdom
import { describe, expect, test, vi } from "vitest";
import { dispatchKey } from "../src/keyhandling";
import { defaultKeymap } from "../src/keymap";
import { Keymap } from "../src/operation";

function ctrlKeydown(key: string): KeyboardEvent {
  return new KeyboardEvent("keydown", { key, ctrlKey: true, cancelable: true });
}

describe("dispatchKey runs only the first matching entry", () => {
  test("duplicate chords fire once, first wins", () => {
    const first = vi.fn();
    const second = vi.fn();
    const keymap: Keymap[] = [
      { id: "one", label: "one", operation: first, ctrl: true, key: "a" },
      { id: "two", label: "two", operation: second, ctrl: true, key: "a" },
    ];
    const input = document.createElement("input");
    const event = ctrlKeydown("a");
    dispatchKey(event, input, keymap);
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).not.toHaveBeenCalled();
    expect(event.defaultPrevented).toBe(true);
  });

  test("no match leaves the event alone", () => {
    const op = vi.fn();
    const keymap: Keymap[] = [
      { id: "one", label: "one", operation: op, ctrl: true, key: "a" },
    ];
    const input = document.createElement("input");
    const event = ctrlKeydown("x");
    dispatchKey(event, input, keymap);
    expect(op).not.toHaveBeenCalled();
    expect(event.defaultPrevented).toBe(false);
  });
});

describe("behaviour K13: given the page already called preventDefault, when a bound chord is pressed, then razorshell still runs it", () => {
  test("Ctrl+K on an already prevented keydown kills to the end of the line", () => {
    const input = document.createElement("input");
    input.type = "text";
    input.value = "foo bar";
    document.body.append(input);
    input.setSelectionRange(3, 3);
    const event = new KeyboardEvent("keydown", { key: "k", ctrlKey: true, cancelable: true });
    event.preventDefault();
    dispatchKey(event, input, defaultKeymap);
    expect(input.value).toBe("foo");
    input.remove();
  });
});

describe("behaviour K4: given a readonly field, when a motion chord is pressed, then the caret moves", () => {
  test.each([
    ["f", false, 5],
    ["b", false, 3],
    ["f", true, 7],
    ["b", true, 0],
  ])("%s (alt %s) from 4 in 'foo bar baz' moves to %d", (key, alt, expected) => {
    const input = document.createElement("input");
    input.type = "text";
    input.value = "foo bar baz";
    input.readOnly = true;
    document.body.append(input);
    input.setSelectionRange(4, 4);
    const event = new KeyboardEvent("keydown", { key, ctrlKey: !alt, altKey: alt, cancelable: true });
    dispatchKey(event, input, defaultKeymap);
    expect(input.selectionStart).toBe(expected);
    expect(input.value).toBe("foo bar baz");
    expect(event.defaultPrevented).toBe(true);
    input.remove();
  });
});

describe("Alt+T with fewer than two words still consumes the key @C1.17", () => {
  test.each(["", "solo", "solo   "])("Alt+T in %j leaves the field alone and cancels the key's default action", (value) => {
    const input = document.createElement("input");
    input.type = "text";
    input.value = value;
    document.body.append(input);
    input.setSelectionRange(value.length, value.length);
    const event = new KeyboardEvent("keydown", { key: "t", altKey: true, cancelable: true });
    dispatchKey(event, input, defaultKeymap);
    expect(input.value).toBe(value);
    expect(event.defaultPrevented).toBe(true);
    input.remove();
  });
});
