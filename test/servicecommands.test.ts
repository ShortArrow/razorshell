/**
 * The worker's half of the reclaimed chords: what it does with a dispatched
 * command once it has asked the active tab about focus.
 *
 * `commandAction` decides, and test/reclaimed*.test.ts cover what the content
 * script does with a run message; neither reaches the worker that turns the
 * tab's answer into a FocusState and the decision into `tabs.remove`,
 * `tabs.create` or a run message. A reserved chord cannot be pressed under CDP,
 * so this drives the registered `commands.onCommand` listener directly with a
 * stub `chrome` that records what the worker calls.
 */
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";

type CommandListener = (command: string) => void;

interface WorkerStub {
  command: (name: string) => void;
  focusReply: () => Promise<unknown>;
  sent: { tabId: number; message: unknown }[];
  removed: number[];
  created: unknown[];
}

const activeTabId = 7;

/**
 * @fn loadWorker
 * @brief Put a stub chrome on globalThis, import the worker once against it and
 *        capture its command listener.
 * @param () => Promise<unknown> focusReply - What the tab answers to the focus query
 * @return Promise<WorkerStub> - The listener trigger and the recorded calls
 */
async function loadWorker(focusReply: () => Promise<unknown>): Promise<WorkerStub> {
  let commandListener: CommandListener | undefined;
  const stub: WorkerStub = {
    command: (name) => commandListener?.(name),
    focusReply,
    sent: [],
    removed: [],
    created: [],
  };
  const listenerSlot = { addListener: () => {} };

  vi.stubGlobal("chrome", {
    runtime: {
      onMessage: listenerSlot,
      onInstalled: listenerSlot,
      getManifest: () => ({ version: "0.0.0" }),
      setUninstallURL: () => Promise.resolve(),
      getURL: (path: string) => `chrome-extension://stub/${path}`,
    },
    permissions: { getAll: () => Promise.resolve({}) },
    i18n: { getMessage: (name: string) => name },
    contextMenus: { create: () => {}, onClicked: listenerSlot },
    action: {
      onClicked: listenerSlot,
      setBadgeText: () => Promise.resolve(),
      setBadgeBackgroundColor: () => Promise.resolve(),
    },
    commands: {
      onCommand: {
        addListener: (listener: CommandListener) => {
          commandListener = listener;
        },
      },
    },
    tabs: {
      query: () => Promise.resolve([{ id: activeTabId }]),
      sendMessage: (tabId: number, message: { type?: string }) => {
        if (message.type === "razorshell-focus-query") return stub.focusReply();
        stub.sent.push({ tabId, message });
        return Promise.resolve();
      },
      remove: (tabId: number) => {
        stub.removed.push(tabId);
        return Promise.resolve();
      },
      create: (properties: unknown) => {
        stub.created.push(properties);
        return Promise.resolve({});
      },
    },
  });

  await import("../src/service");
  return stub;
}

/** Settle the listener's promise chain: tabs.query, the focus query, the action. */
async function settle(): Promise<void> {
  for (let turn = 0; turn < 10; turn += 1) await Promise.resolve();
}

/**
 * The worker's first import transforms its module graph, which can pass the
 * 5 s test budget on a busy machine; the transforms survive
 * `vi.resetModules()`, so loading it once here keeps that cost out of the tests.
 */
beforeAll(async () => {
  await loadWorker(() => Promise.resolve(undefined));
  vi.unstubAllGlobals();
}, 60_000);

beforeEach(() => {
  vi.resetModules();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("the worker routes a reclaimed chord by the tab's answer @C1.18", () => {
  test("a focused field in an enabled frame gets the operation, and no tab closes", async () => {
    const worker = await loadWorker(() => Promise.resolve({ textFieldFocused: true, enabled: true }));

    worker.command("unix_word_rubout");
    await settle();

    expect(worker.sent).toEqual([
      { tabId: activeTabId, message: { type: "razorshell-run-operation", operation: "unix_word_rubout" } },
    ]);
    expect(worker.removed).toEqual([]);
  });

  test("nothing focused closes the active tab for the rubout chord", async () => {
    const worker = await loadWorker(() => Promise.resolve({ textFieldFocused: false, enabled: true }));

    worker.command("unix_word_rubout");
    await settle();

    expect(worker.removed).toEqual([activeTabId]);
    expect(worker.sent).toEqual([]);
  });

  test("nothing focused opens a tab for the transpose chord", async () => {
    const worker = await loadWorker(() => Promise.resolve({ textFieldFocused: false, enabled: true }));

    worker.command("transpose_chars");
    await settle();

    expect(worker.created).toEqual([{}]);
    expect(worker.sent).toEqual([]);
  });

  /**
   * A chrome:// page or the Web Store admits no content script, so the focus
   * query rejects there; the chord must still do what the browser would have.
   */
  test("a tab with no content script to answer still closes", async () => {
    const worker = await loadWorker(() => Promise.reject(new Error("Receiving end does not exist.")));

    worker.command("unix_word_rubout");
    await settle();

    expect(worker.removed).toEqual([activeTabId]);
    expect(worker.sent).toEqual([]);
  });

  /** A frame still starting up has no listener, and the query resolves empty. */
  test("a tab whose content script answers nothing still closes", async () => {
    const worker = await loadWorker(() => Promise.resolve(undefined));

    worker.command("unix_word_rubout");
    await settle();

    expect(worker.removed).toEqual([activeTabId]);
    expect(worker.sent).toEqual([]);
  });

  test("a focused field in a frame the URL policy turned off closes the tab", async () => {
    const worker = await loadWorker(() => Promise.resolve({ textFieldFocused: true, enabled: false }));

    worker.command("unix_word_rubout");
    await settle();

    expect(worker.removed).toEqual([activeTabId]);
    expect(worker.sent).toEqual([]);
  });

  test("an unknown command does nothing", async () => {
    const worker = await loadWorker(() => Promise.resolve({ textFieldFocused: true, enabled: true }));

    worker.command("not_a_command");
    await settle();

    expect(worker.sent).toEqual([]);
    expect(worker.removed).toEqual([]);
    expect(worker.created).toEqual([]);
  });
});
