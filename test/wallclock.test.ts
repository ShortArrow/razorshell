import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { arm, limitMs } from "./wallclock";

const tenMinutes = 10 * 60 * 1000;

describe("limitMs", () => {
  test.each([
    ["unset", undefined, tenMinutes],
    ["not a number", "soon", tenMinutes],
    ["zero", "0", tenMinutes],
    ["negative", "-5", tenMinutes],
    ["a positive number", "25000", 25000],
  ])("given the limit %s (%s), the run gets %d ms", (_name, value, expected) => {
    expect(limitMs({ RAZORSHELL_TEST_LIMIT_MS: value })).toBe(expected);
  });
});

describe("arm", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  test("given a single run, when the limit passes, then the tree is killed", () => {
    const kill = vi.fn();
    arm(false, { RAZORSHELL_TEST_LIMIT_MS: "1000" }, kill);
    vi.advanceTimersByTime(999);
    expect(kill).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(kill).toHaveBeenCalledWith(1000);
  });

  test("given a single run, when it ends before the limit, then nothing is killed", () => {
    const kill = vi.fn();
    const teardown = arm(false, { RAZORSHELL_TEST_LIMIT_MS: "1000" }, kill);
    teardown();
    vi.advanceTimersByTime(5000);
    expect(kill).not.toHaveBeenCalled();
  });

  test("given a watch session, when the limit passes, then nothing is killed", () => {
    const kill = vi.fn();
    arm(true, { RAZORSHELL_TEST_LIMIT_MS: "1000" }, kill);
    vi.advanceTimersByTime(5000);
    expect(kill).not.toHaveBeenCalled();
  });
});
