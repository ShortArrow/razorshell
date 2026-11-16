/**
 * The permission surface the extension ships with.
 *
 * Every permission a manifest lists is shown to the user at install time and is
 * granted for the life of the extension, so a permission nothing calls is a
 * capability handed over for nothing in return. Editing runs entirely inside the
 * page through the statically declared content scripts, which need no
 * `activeTab` grant and no `scripting` API. `contextMenus` puts the tutorial
 * on the toolbar icon's menu and installs without a warning. Asserting the whole array rather
 * than the absence of two names is what makes a silently re-added permission go
 * red.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";

const manifest = JSON.parse(
  readFileSync(join(__dirname, "..", "src", "manifest.json"), "utf8"),
) as { version: string; permissions: string[]; host_permissions: string[] };

const packageJson = JSON.parse(
  readFileSync(join(__dirname, "..", "package.json"), "utf8"),
) as { version: string };

describe("the shipped manifest", () => {
  test("the manifest asks for storage, the icon's menu and hosts and nothing else", () => {
    expect(manifest.permissions).toEqual(["storage", "contextMenus"]);
    expect(manifest.host_permissions).toEqual(["*://*/*"]);
  });

  test("package.json and the manifest carry the same version", () => {
    expect(manifest.version).toBe(packageJson.version);
  });
});

/**
 * One manifest serves Chrome and Firefox (ADR-0020). Chrome runs the
 * background as a service worker and ignores `scripts` from Chrome 121;
 * Firefox runs `scripts` and ignores `service_worker` from Firefox 121. Both
 * keys name the same file, and each browser's floor is stated so that an
 * older one is never offered a manifest it refuses or a consent it cannot
 * read.
 */
describe("the manifest both browsers read", () => {
  const crossBrowser = manifest as unknown as {
    background: { service_worker?: string; scripts?: string[] };
    minimum_chrome_version?: string;
    browser_specific_settings?: {
      gecko?: {
        id?: string;
        strict_min_version?: string;
        data_collection_permissions?: { required: string[]; optional?: string[] };
      };
    };
  };

  test("the background runs service.js as Chrome's worker and as Firefox's script", () => {
    expect(crossBrowser.background).toEqual({
      service_worker: "service.js",
      scripts: ["service.js"],
    });
  });

  test("Chrome 121 is the oldest Chrome, the first to ignore background scripts", () => {
    expect(crossBrowser.minimum_chrome_version).toBe("121");
  });

  test("Firefox 140 is the oldest Firefox, the first to read the data collection consent", () => {
    expect(crossBrowser.browser_specific_settings?.gecko?.strict_min_version).toBe("140.0");
  });

  test("Firefox knows the extension by a fixed ID, which signing requires", () => {
    expect(crossBrowser.browser_specific_settings?.gecko?.id).toBe("@razorshell.shortarrow");
  });

  test("Firefox is told the extension collects no data, required or optional", () => {
    expect(crossBrowser.browser_specific_settings?.gecko?.data_collection_permissions).toEqual({
      required: ["none"],
    });
  });
});

/**
 * The store takes the listing's short description from the manifest's
 * `description`, resolved per locale, and refuses an upload whose text is
 * longer than 132 characters. The rejection arrives only at upload time, so
 * the limit is held here instead.
 */
describe("the store's short description", () => {
  const localesDir = join(__dirname, "..", "src", "_locales");
  test.each(readdirSync(localesDir))("%s fits the store's 132 characters", (locale) => {
    const messages = JSON.parse(
      readFileSync(join(localesDir, locale, "messages.json"), "utf8"),
    ) as { description: { message: string } };
    const text = messages.description.message;
    expect(text).toBe(text.trim());
    expect([...text].length).toBeLessThanOrEqual(132);
  });
});
