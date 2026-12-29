// @vitest-environment jsdom
import { describe, expect, test } from "vitest";
import { compositionTracker } from "../src/composition";

function field(): HTMLInputElement {
  const input = document.createElement("input");
  document.body.append(input);
  return input;
}

describe("behaviour K11: the composition state follows the element that started it", () => {
  test("given a composition started in a field, when asked about that field, then it is composing", () => {
    const tracker = compositionTracker();
    const first = field();
    tracker.start(first);
    expect(tracker.isComposingIn(first)).toBe(true);
  });

  test("given a composition that ended, when asked, then nothing is composing", () => {
    const tracker = compositionTracker();
    const first = field();
    tracker.start(first);
    tracker.end();
    expect(tracker.isComposingIn(first)).toBe(false);
  });

  test("given the composing field removed mid-composition, when another field is asked about, then it is not composing", () => {
    const tracker = compositionTracker();
    const first = field();
    const second = field();
    tracker.start(first);
    first.remove();
    expect(tracker.isComposingIn(second)).toBe(false);
  });

  test("given the composing field removed and put back, when asked, then the lapsed state does not return", () => {
    const tracker = compositionTracker();
    const first = field();
    tracker.start(first);
    first.remove();
    expect(tracker.isComposingIn(first)).toBe(false);
    document.body.append(first);
    expect(tracker.isComposingIn(first)).toBe(false);
  });

  test("given a composition in one field, when another field is asked about, then it is not composing", () => {
    const tracker = compositionTracker();
    const first = field();
    const second = field();
    tracker.start(first);
    expect(tracker.isComposingIn(second)).toBe(false);
  });
});
