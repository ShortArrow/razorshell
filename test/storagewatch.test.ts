/**
 * The storage subscription every settings store shares. A store follows one
 * key in `chrome.storage.sync`; a change to another key, or to the same key in
 * another area, must not reach its subscribers.
 */
import { beforeEach, describe, expect, test, vi } from "vitest";
import { createCallbackList, onSyncKeyChange } from "../src/storagewatch";

type ChangeListener = (changes: Record<string, { newValue?: unknown }>, area: string) => void;

let chromeListeners: ChangeListener[];

function fire(area: string, key: string, change: { newValue?: unknown }): void {
  for (const listener of chromeListeners) listener({ [key]: change }, area);
}

beforeEach(() => {
  chromeListeners = [];
  vi.stubGlobal("chrome", {
    storage: { onChanged: { addListener: (listener: ChangeListener) => chromeListeners.push(listener) } },
  });
});

describe("onSyncKeyChange", () => {
  test("a change to the key in the sync area passes its new value", () => {
    const seen: unknown[] = [];
    onSyncKeyChange("theme", (value) => seen.push(value));
    fire("sync", "theme", { newValue: "dark" });
    expect(seen).toEqual(["dark"]);
  });

  test("the same key changing in the local area is ignored", () => {
    const seen: unknown[] = [];
    onSyncKeyChange("theme", (value) => seen.push(value));
    fire("local", "theme", { newValue: "dark" });
    expect(seen).toEqual([]);
  });

  test("another key changing in the sync area is ignored", () => {
    const seen: unknown[] = [];
    onSyncKeyChange("theme", (value) => seen.push(value));
    fire("sync", "language", { newValue: "ja" });
    expect(seen).toEqual([]);
  });

  test("a removed key passes undefined", () => {
    const seen: unknown[] = [];
    onSyncKeyChange("theme", (value) => seen.push(value));
    fire("sync", "theme", {});
    expect(seen).toEqual([undefined]);
  });
});

describe("createCallbackList", () => {
  test("a callback added during a notification is called from the next one", () => {
    const list = createCallbackList<number>();
    const late: number[] = [];
    list.add(() => list.add((value) => late.push(value)));
    list.notify(1);
    expect(late).toEqual([]);
    list.notify(2);
    expect(late).toEqual([2]);
  });

  test("releasing a callback during a notification still lets this one finish", () => {
    const list = createCallbackList();
    const calls: string[] = [];
    let releaseSecond = () => {};
    list.add(() => {
      calls.push("first");
      releaseSecond();
    });
    releaseSecond = list.add(() => calls.push("second"));
    list.notify();
    list.notify();
    expect(calls).toEqual(["first", "second", "first"]);
  });
});
