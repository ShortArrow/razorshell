import { describe, expect, test } from "vitest";
import { parseSettings, serializeSettings, SettingsFile } from "../src/settingsio";

const full: SettingsFile = {
  version: 1,
  urlPolicy: {
    defaultAction: "allow",
    rules: [
      { pattern: "https://example.com/**", matchType: "glob", action: "deny" },
    ],
  },
  keymapOverrides: {
    move_cursor_to_the_beginning: { key: "m", ctrl: true },
  },
  language: "ja",
  theme: "dark",
  enableContentEditable: true,
};

function expectError(text: string, fragment: string) {
  const result = parseSettings(text);
  expect(result.ok).toBe(false);
  if (result.ok === false) {
    expect(result.error).toContain(fragment);
  }
}

describe("serializeSettings", () => {
  test("round trips through parseSettings", () => {
    const result = parseSettings(serializeSettings(full));
    expect(result).toEqual({ ok: true, settings: full });
  });

  test("output is pretty printed for hand editing", () => {
    const text = serializeSettings(full);
    expect(text).toContain("\n");
    expect(text).toContain('  "version": 1');
  });
});

describe("parseSettings rejects @C1.7", () => {
  test("invalid json", () => {
    expectError("{nope", "JSON");
  });
  test("a non-object document", () => {
    expectError('"hello"', "object");
  });
  test("a missing version", () => {
    expectError('{"language":"ja"}', "version");
  });
  test("an unsupported version", () => {
    expectError('{"version":2}', "version");
  });
  test("a missing version says it is missing rather than wrong", () => {
    expectError('{"language":"ja"}', "version is required");
  });
  test("an unknown top-level key, naming it", () => {
    expectError('{"version":1,"foo":true}', "foo");
  });
  test("a rule with an unknown matchType", () => {
    expectError(
      '{"version":1,"urlPolicy":{"defaultAction":"allow","rules":[{"pattern":"x","matchType":"prefix","action":"deny"}]}}',
      "matchType",
    );
  });
  test("a rule with an unknown action", () => {
    expectError(
      '{"version":1,"urlPolicy":{"defaultAction":"allow","rules":[{"pattern":"x","matchType":"exact","action":"block"}]}}',
      "action",
    );
  });
  test("a policy whose rules are not an array", () => {
    expectError(
      '{"version":1,"urlPolicy":{"defaultAction":"allow","rules":{}}}',
      "rules",
    );
  });
  test("an override without a key", () => {
    expectError(
      '{"version":1,"keymapOverrides":{"move_cursor_to_the_beginning":{"ctrl":true}}}',
      "key",
    );
  });
  test("an override with a non-boolean modifier", () => {
    expectError(
      '{"version":1,"keymapOverrides":{"move_cursor_to_the_beginning":{"key":"m","ctrl":"yes"}}}',
      "ctrl",
    );
  });
  test("an override id absent from the default keymap, naming it", () => {
    expectError(
      '{"version":1,"keymapOverrides":{"move_cursor_to_the_begining":{"key":"m","ctrl":true}}}',
      "move_cursor_to_the_begining",
    );
  });
  test("an override whose key is the empty string", () => {
    expectError(
      '{"version":1,"keymapOverrides":{"move_cursor_to_the_beginning":{"key":""}}}',
      "key",
    );
  });
  test("a defaultAction outside allow and deny", () => {
    expectError(
      '{"version":1,"urlPolicy":{"defaultAction":"ask","rules":[]}}',
      "defaultAction",
    );
  });
  test("a language outside auto and the packaged locales", () => {
    expectError('{"version":1,"language":"xx"}', "language");
  });
  test("a theme outside light and dark", () => {
    expectError('{"version":1,"theme":"blue"}', "theme");
  });
  test("a non-boolean enableContentEditable", () => {
    expectError('{"version":1,"enableContentEditable":"yes"}', "enableContentEditable");
  });
  test("a regex rule that repeats a repeating group, naming the rule", () => {
    expectError(
      '{"version":1,"urlPolicy":{"defaultAction":"allow","rules":[{"pattern":"(x+x+)+y","matchType":"regex","action":"deny"}]}}',
      "urlPolicy.rules[0].pattern",
    );
  });
  test("an override on a plain typing key, naming the id", () => {
    expectError(
      '{"version":1,"keymapOverrides":{"move_cursor_to_the_beginning":{"key":"e"}}}',
      "keymapOverrides.move_cursor_to_the_beginning",
    );
  });
  test("an override on a plain typing key, saying it would shadow typing", () => {
    expectError(
      '{"version":1,"keymapOverrides":{"move_cursor_to_the_beginning":{"key":"e"}}}',
      "shadow typing",
    );
  });
});

describe("parseSettings accepts", () => {
  test("a partial document, leaving absent keys undefined", () => {
    const result = parseSettings('{"version":1,"language":"ja"}');
    expect(result).toEqual({ ok: true, settings: { version: 1, language: "ja" } });
  });
  test("auto as a language", () => {
    const result = parseSettings('{"version":1,"language":"auto"}');
    expect(result.ok).toBe(true);
  });
  test("the same text as a glob pattern, which is not a regular expression", () => {
    const result = parseSettings(
      '{"version":1,"urlPolicy":{"defaultAction":"allow","rules":[{"pattern":"(x+x+)+y","matchType":"glob","action":"deny"}]}}',
    );
    expect(result.ok).toBe(true);
  });
  test("a legacy exact rule longer than 512 characters is accepted", () => {
    const pattern = "https://example.com/" + "a".repeat(580);
    const result = parseSettings(JSON.stringify({
      version: 1,
      urlPolicy: { defaultAction: "allow", rules: [{ pattern, matchType: "exact", action: "deny" }] },
    }));
    expect(pattern).toHaveLength(600);
    expect(result.ok).toBe(true);
  });
  test("a subdomain regex ending on a dot is accepted", () => {
    const result = parseSettings(
      '{"version":1,"urlPolicy":{"defaultAction":"allow","rules":[{"pattern":"^https://(\\\\w+\\\\.)+example\\\\.com/","matchType":"regex","action":"deny"}]}}',
    );
    expect(result).toEqual({
      ok: true,
      settings: {
        version: 1,
        urlPolicy: {
          defaultAction: "allow",
          rules: [{ pattern: "^https://(\\w+\\.)+example\\.com/", matchType: "regex", action: "deny" }],
        },
      },
    });
  });
  test("an override on a key that does not type", () => {
    const result = parseSettings(
      '{"version":1,"keymapOverrides":{"move_cursor_to_the_beginning":{"key":"Home"}}}',
    );
    expect(result).toEqual({
      ok: true,
      settings: { version: 1, keymapOverrides: { move_cursor_to_the_beginning: { key: "Home" } } },
    });
  });
});
