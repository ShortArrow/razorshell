/**
 * What the content script does when the URL policy for its frame changes.
 *
 * The e2e suite shows a deny emptying the ring and the yank record, through
 * real key presses. It cannot see the revert-line snapshots, and it does not
 * run on every `pnpm check`. This imports the content script once against a
 * stub `chrome`, drives the registered `storage.onChanged` listener and the
 * history events, and reads the ring, yank and revert-line state the script
 * shares with the modules it imports.
 */
// @vitest-environment jsdom
import { afterAll, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { clearRing, recordKill, ringSnapshot } from "../src/killring";
import { applyYank, canYankPop, clearYankRecord } from "../src/yank";
import { focusValue, forgetFocusValues, noteFocus } from "../src/revertline";
import { UrlPolicy } from "../src/urlrules";

type ChangeListener = (changes: Record<string, { newValue?: unknown }>, area: string) => void;

const changeListeners: ChangeListener[] = [];
const stateReports: unknown[] = [];

const allowAll: UrlPolicy = { defaultAction: "allow", rules: [] };

function denyPath(path: string): UrlPolicy {
  return {
    defaultAction: "allow",
    rules: [{ pattern: `${location.origin}${path}`, matchType: "exact", action: "deny" }],
  };
}

/**
 * @fn storePolicy
 * @brief Announce a policy the way chrome.storage does after a write to sync.
 * @param UrlPolicy policy - The new value of the urlPolicy key
 * @return void
 */
function storePolicy(policy: UrlPolicy): void {
  for (const listener of changeListeners) listener({ urlPolicy: { newValue: policy } }, "sync");
}

function lastReportedEnabled(): unknown {
  return (stateReports.at(-1) as { enabled?: boolean } | undefined)?.enabled;
}

function makeInput(value: string): HTMLInputElement {
  const el = document.createElement("input");
  el.type = "text";
  el.value = value;
  document.body.append(el);
  el.setSelectionRange(value.length, value.length);
  return el;
}

/** Gives the frame a ring entry, a yank record and a revert-line snapshot. */
function seedTextState(field: HTMLInputElement): void {
  noteFocus(field);
  recordKill({
    direction: "forward",
    text: "killed",
    elementToken: field,
    caretBefore: 0,
    caretAfter: 0,
    storable: true,
  });
  applyYank(field, "yanked");
}

beforeAll(async () => {
  const emptyStore = { get: (defaults: object) => Promise.resolve(defaults), set: () => Promise.resolve() };
  vi.stubGlobal("chrome", {
    runtime: {
      sendMessage: (message: unknown) => {
        stateReports.push(message);
        return Promise.resolve();
      },
      onMessage: { addListener: () => {} },
      getURL: (path: string) => `chrome-extension://stub/${path}`,
    },
    i18n: { getMessage: (name: string) => name, getUILanguage: () => "en" },
    storage: {
      sync: emptyStore,
      local: emptyStore,
      onChanged: { addListener: (listener: ChangeListener) => changeListeners.push(listener) },
    },
  });
  vi.spyOn(console, "log").mockImplementation(() => {});
  await import("../src/content");
  await vi.waitFor(() => expect(stateReports).not.toHaveLength(0));
}, 60_000);

afterAll(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

beforeEach(() => {
  history.replaceState(null, "", "/");
  storePolicy(allowAll);
  clearRing();
  clearYankRecord();
  forgetFocusValues();
  document.body.replaceChildren();
});

describe("a deny drops the text the frame holds @C1.15 @C1.16", () => {
  test("a deny for this page empties the ring, the yank record and the focus snapshots", () => {
    const field = makeInput("typed");
    seedTextState(field);

    storePolicy(denyPath("/"));

    expect(ringSnapshot()).toEqual([]);
    expect(canYankPop(field)).toBe(false);
    expect(focusValue(field)).toBeUndefined();
  });

  test("a policy that still allows this page keeps them", () => {
    const field = makeInput("typed");
    seedTextState(field);

    storePolicy(denyPath("/elsewhere"));

    expect(ringSnapshot()).toEqual(["killed"]);
    expect(canYankPop(field)).toBe(true);
    expect(focusValue(field)).toBe("typed");
  });

  test("the top frame reports the outcome as its enabled state", () => {
    storePolicy(denyPath("/"));
    expect(lastReportedEnabled()).toBe(false);

    storePolicy(allowAll);
    expect(lastReportedEnabled()).toBe(true);
  });
});

describe("a same-document navigation decides again against the policy in hand @C1.4", () => {
  for (const event of ["popstate", "hashchange"] as const) {
    test(`${event} to a denied path disables the frame and drops its text`, () => {
      storePolicy(denyPath("/denied"));
      const field = makeInput("typed");
      seedTextState(field);
      expect(lastReportedEnabled()).toBe(true);

      history.replaceState(null, "", "/denied");
      window.dispatchEvent(new Event(event));

      expect(lastReportedEnabled()).toBe(false);
      expect(ringSnapshot()).toEqual([]);
    });
  }

  test("the page hook's navigation event does the same", () => {
    storePolicy(denyPath("/denied"));
    history.replaceState(null, "", "/denied");

    document.dispatchEvent(new Event("razorshell-navigate"));

    expect(lastReportedEnabled()).toBe(false);
  });

  test("navigating back to an allowed path enables the frame again", () => {
    history.replaceState(null, "", "/denied");
    storePolicy(denyPath("/denied"));
    expect(lastReportedEnabled()).toBe(false);

    history.replaceState(null, "", "/");
    window.dispatchEvent(new Event("popstate"));

    expect(lastReportedEnabled()).toBe(true);
  });
});
