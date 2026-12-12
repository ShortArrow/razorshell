/**
 * The inspector's toast: one at a time, dismissed by a click or after eight
 * seconds, and a timer left over from a replaced toast does not take down the
 * toast that replaced it.
 */
// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { showToast } from "../src/inspecttoast";

const toastId = "razorshell-inspect-toast";

function toast(): HTMLElement | null {
  return document.getElementById(toastId);
}

function shownText(): string[] {
  return [...(toast()?.children ?? [])].map((line) => line.textContent ?? "");
}

beforeEach(() => {
  vi.useFakeTimers();
  document.body.replaceChildren();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("showToast", () => {
  test("draws the title, then one line per body element", () => {
    showToast("Conflicts", ["Ctrl+A — beginning of line", "Ctrl+E — end of line"]);

    expect(shownText()).toEqual(["Conflicts", "Ctrl+A — beginning of line", "Ctrl+E — end of line"]);
  });

  test("puts text in as text, not as markup", () => {
    showToast("<b>title</b>", ["<img src=x>"]);

    expect(shownText()).toEqual(["<b>title</b>", "<img src=x>"]);
    expect(toast()?.querySelector("b, img")).toBeNull();
  });

  test("a second toast replaces the first", () => {
    showToast("first", []);
    showToast("second", []);

    expect(document.querySelectorAll(`#${toastId}`)).toHaveLength(1);
    expect(shownText()).toEqual(["second"]);
  });

  test("a click dismisses it", () => {
    showToast("title", []);

    toast()?.click();

    expect(toast()).toBeNull();
  });

  test("it is dismissed eight seconds after it appears, and not before", () => {
    showToast("title", []);

    vi.advanceTimersByTime(7999);
    expect(toast()).not.toBeNull();
    vi.advanceTimersByTime(1);
    expect(toast()).toBeNull();
  });

  test("the replaced toast's timer leaves the newer toast in place", () => {
    showToast("first", []);
    vi.advanceTimersByTime(5000);
    showToast("second", []);

    vi.advanceTimersByTime(3000);

    expect(shownText()).toEqual(["second"]);
    vi.advanceTimersByTime(5000);
    expect(toast()).toBeNull();
  });
});
