/**
 * The grapheme regions where `Intl.Segmenter` is missing: the fallback takes one
 * code point whole, and a caret parked on the low half of a surrogate pair is
 * moved back onto the pair's start rather than splitting it.
 */
import { afterEach, describe, expect, test, vi } from "vitest";

async function regionsWithoutSegmenter() {
  vi.stubGlobal("Intl", { ...Intl, Segmenter: undefined });
  vi.resetModules();
  return import("../src/killregion");
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe("grapheme regions without Intl.Segmenter", () => {
  const value = "a\u{1F600}b";

  test("a caret on the low surrogate takes the whole pair forward", async () => {
    const { nextGraphemeRegion } = await regionsWithoutSegmenter();
    expect(nextGraphemeRegion(value, 2, 2)).toEqual({ start: 1, end: 3 });
  });

  test("the code point before the caret goes whole backward", async () => {
    const { previousGraphemeRegion } = await regionsWithoutSegmenter();
    expect(previousGraphemeRegion(value, 3, 3)).toEqual({ start: 1, end: 3 });
  });

  test("a lone low surrogate at the start is taken alone", async () => {
    const { nextGraphemeRegion } = await regionsWithoutSegmenter();
    expect(nextGraphemeRegion("\uDE00x", 0, 0)).toEqual({ start: 0, end: 1 });
  });
});
