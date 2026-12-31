/**
 * Firefox smoke suite for the unpacked extension (ADR-0020).
 *
 * It checks only what differs in Firefox: that the manifest both browsers read
 * installs, that both content scripts start, what Firefox answers to the APIs
 * the extension branches on, what a withdrawn host permission leaves, and which
 * survey address Firefox opens on uninstall. Behaviour the Chromium e2e suite
 * already covers is not repeated here.
 *
 * Playwright drives extensions in Chromium only, so its runner hosts the tests
 * and Puppeteer drives Firefox over WebDriver BiDi. The whole file is one
 * serial scenario over a single browser; the last two tests withdraw the host
 * permissions and uninstall the extension, and neither can be undone in the
 * same browser, since `permissions.request` needs a user gesture.
 *
 * Extension pages open only when Firefox runs with
 * `MOZ_REMOTE_ALLOW_SYSTEM_ACCESS`, which is passed in the launched Firefox's
 * own environment and nowhere else. The extension's UUID is pinned through
 * `extensions.webextensions.uuids` so its pages have a known address. Every
 * proxy points at a closed local port: 127.0.0.1 bypasses the proxy, and the
 * survey form never loads, its address being read from the error page.
 */
import { test, expect } from "@playwright/test";
import puppeteer, { type Browser, type Page } from "puppeteer";
import { uninstallSurveyUrl } from "../../src/uninstall";
import http from "node:http";
import type { AddressInfo } from "node:net";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const distPath = path.resolve(here, "../../dist");
const extensionId = "@razorshell.shortarrow";
const extensionUuid = "6b1f8a4e-2c3d-4e5f-9a0b-1c2d3e4f5a6b";
const closedPort = 9;

/**
 * The served page records, from an inline script that runs before any other,
 * whether `addEventListener` is still the browser's own, and logs every
 * keydown reaching the window with whether it was trusted.
 */
const testPage = `<!doctype html>
<script>
  window.listenerNativeAtParse = /\\[native code\\]/.test(EventTarget.prototype.addEventListener.toString());
  window.keydowns = [];
  window.addEventListener("keydown", (e) => window.keydowns.push({ key: e.key, trusted: e.isTrusted }), true);
</script>
<input id="field">`;

let server: http.Server;
let origin: string;
let firefox: Browser;
let page: Page;
let extensionPage: Page;
let installedId: string;

async function delay(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

async function until<T>(probe: () => Promise<T | undefined>, what: string): Promise<T> {
  const deadline = Date.now() + 15_000;
  for (;;) {
    const found = await probe().catch(() => undefined);
    if (found !== undefined) return found;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${what}`);
    await delay(100);
  }
}

/**
 * Firefox never reports an extension page's navigation as finished over
 * BiDi, so the navigation is started without waiting and the page is polled
 * until its document answers from the extension's origin.
 */
async function openExtensionPage(target: Page, file: string): Promise<void> {
  void target.goto(`moz-extension://${extensionUuid}/${file}`).catch(() => {});
  await until(
    () =>
      target.evaluate(() =>
        location.protocol === "moz-extension:" && document.readyState !== "loading"
          ? true
          : undefined,
      ),
    file,
  );
}

/**
 * The replies to the focus query the background worker sends, gathered from
 * every tab. A content script answers only from the frame that holds focus,
 * so an empty list after the page has loaded and its field is focused means
 * no content script runs there.
 */
function focusReplies(): Promise<unknown[]> {
  return extensionPage.evaluate(async () => {
    const tabs = await chrome.tabs.query({});
    const replies = await Promise.allSettled(
      tabs.map((tab) => chrome.tabs.sendMessage(tab.id ?? -1, { type: "razorshell-focus-query" })),
    );
    return replies.flatMap((reply) =>
      reply.status === "fulfilled" && reply.value !== undefined ? [reply.value] : [],
    );
  });
}

/** Loads the served page to its load event, brings it forward and focuses its field. */
async function focusedField(): Promise<void> {
  await page.goto(origin, { waitUntil: "load" });
  await page.bringToFront();
  await page.focus("#field");
}

/** Waits until the content script reports the field focused, then types into it. */
async function freshField(text: string): Promise<void> {
  await focusedField();
  await until(
    async () => ((await focusReplies()).length > 0 ? true : undefined),
    "the content script to answer",
  );
  await page.type("#field", text);
}

async function chord(key: string): Promise<void> {
  await page.keyboard.down("Control");
  await page.keyboard.press(key as Parameters<Page["keyboard"]["press"]>[0]);
  await page.keyboard.up("Control");
}

/** Whether `addEventListener` was still native when the page's first script ran. */
function listenerNativeAtParse(): Promise<boolean> {
  return page.evaluate(() => (window as unknown as { listenerNativeAtParse: boolean }).listenerNativeAtParse);
}

function fieldValue(): Promise<string> {
  return page.$eval("#field", (el) => (el as HTMLInputElement).value);
}

test.describe.configure({ mode: "serial" });

test.beforeAll(async () => {
  if (!fs.existsSync(path.join(distPath, "manifest.json"))) {
    throw new Error(
      `No built extension at ${distPath}. Run \`pnpm build\` before \`pnpm test:firefox\`.`,
    );
  }
  server = http.createServer((_req, res) => {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(testPage);
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;

  firefox = await puppeteer.launch({
    browser: "firefox",
    headless: true,
    env: { ...process.env, MOZ_REMOTE_ALLOW_SYSTEM_ACCESS: "1" },
    extraPrefsFirefox: {
      "extensions.webextensions.uuids": JSON.stringify({ [extensionId]: extensionUuid }),
      "network.proxy.type": 1,
      "network.proxy.http": "127.0.0.1",
      "network.proxy.http_port": closedPort,
      "network.proxy.ssl": "127.0.0.1",
      "network.proxy.ssl_port": closedPort,
    },
  });
  installedId = await firefox.installExtension(distPath);
  page = await firefox.newPage();
  extensionPage = await firefox.newPage();
  await openExtensionPage(extensionPage, "options.html");
});

test.afterAll(async () => {
  await firefox?.close();
  server?.close();
});

test("Firefox installs dist/ under the ID the manifest fixes", async () => {
  expect(installedId).toBe(extensionId);
});

test("the page hook replaces addEventListener before the page's first script runs", async () => {
  await page.goto(origin, { waitUntil: "domcontentloaded" });
  expect(await listenerNativeAtParse()).toBe(false);
});

test("a chord typed as real input reaches the page trusted and edits the field", async () => {
  await freshField("hello world");
  await chord("a");
  await chord("k");
  expect(await fieldValue()).toBe("");
  const keydowns = await page.evaluate(
    () => (window as unknown as { keydowns: { key: string; trusted: boolean }[] }).keydowns,
  );
  expect(keydowns.filter((k) => k.key === "k")).toEqual([{ key: "k", trusted: true }]);
});

test("Ctrl+Z takes back Alt+L, Alt+C and Alt+T in Firefox", async () => {
  // behaviour K9
  const cases: [string, string, number, string][] = [
    ["l", "HELLO world", 0, "hello world"],
    ["c", "hELLO world", 0, "Hello world"],
    ["t", "one two", 3, "two one"],
  ];
  for (const [key, before, caret, after] of cases) {
    await freshField(before);
    await page.$eval("#field", (el, at) => (el as HTMLInputElement).setSelectionRange(at, at), caret);
    await page.keyboard.down("Alt");
    await page.keyboard.press(key as Parameters<Page["keyboard"]["press"]>[0]);
    await page.keyboard.up("Alt");
    expect(await fieldValue()).toBe(after);
    await chord("z");
    expect(await fieldValue()).toBe(before);
  }
});

test("the two reclaimed chords are commands Firefox ships with no key", async () => {
  const commands = await extensionPage.evaluate(() => chrome.commands.getAll());
  expect(commands.map(({ name, shortcut }) => ({ name, shortcut }))).toEqual([
    { name: "unix_word_rubout", shortcut: "" },
    { name: "transpose_chars", shortcut: "" },
  ]);
});

test("with both host permissions removed, neither script runs and the field keeps its text", async () => {
  const before = await extensionPage.evaluate(() => chrome.permissions.getAll());
  expect([...(before.origins ?? [])].sort()).toEqual(["*://*/*", "<all_urls>"]);
  await extensionPage.evaluate(() =>
    chrome.permissions.remove({ origins: ["*://*/*", "<all_urls>"] }),
  );

  await focusedField();
  expect(await focusReplies()).toEqual([]);
  await page.type("#field", "hello world");
  await chord("a");
  await chord("k");
  expect(await fieldValue()).toBe("hello world");
  expect(await listenerNativeAtParse()).toBe(true);
});

test("after an uninstall Firefox opens the survey form without the version", async () => {
  await firefox.uninstallExtension(extensionId);
  const opened = await until(async () => {
    for (const each of await firefox.pages()) {
      const failed = new URL(each.url());
      const requested = failed.protocol === "about:" ? failed.searchParams.get("u") : null;
      if (requested?.startsWith("https://docs.google.com/")) return new URL(requested);
    }
    return undefined;
  }, "the survey tab");
  expect(opened.href).toBe(uninstallSurveyUrl(undefined));
  expect([...opened.searchParams.keys()]).toEqual([]);
});
