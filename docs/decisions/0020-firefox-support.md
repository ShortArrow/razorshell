# ADR-0020: What a Firefox build of razorshell supports, and how it is built, tested and shipped

Status: Draft

## Context

For Chrome, `pnpm build`
writes one `dist/`, whose manifest is `src/manifest.json`;
`tests/e2e/extension.spec.ts` loads that directory into Playwright's
Chromium with `--load-extension`; `release.yml` zips it for the
Chrome Web Store.

`web-ext lint`, Mozilla's checker for Firefox extensions, run on the
0.0.10 `dist/`, reports two errors, both in the manifest:

- `MANIFEST_FIELD_UNSUPPORTED`: "/background/service_worker" is not
  supported. Firefox runs the background as `background.scripts`.
  `src/service.ts` registers all its listeners at the top level,
  which an event page also wakes for.
- `EXTENSION_ID_REQUIRED`: "The extension ID is required in Manifest
  Version 3 and above", set as `browser_specific_settings.gecko.id`.

Its 23 warnings are of two kinds. Twenty-one are `STORAGE_SYNC`:
`storage.sync` can misbehave in a temporary load without that ID.
Two are `UNSAFE_VAR_ASSIGNMENT` in `options2.js`, which is React
DOM's own handling of `dangerouslySetInnerHTML`; `src/` assigns no
`innerHTML`. One notice says
`browser_specific_settings.gecko.data_collection_permissions` will be
required.

The lint checks the manifest and the code's shape only. It says
nothing about these, which the Chrome build depends on:

- `pagehook.js` runs as a content script in `world: "MAIN"` at
  `document_start` in every frame.
- Both content scripts match `<all_urls>`, and the manifest asks for
  `host_permissions` `*://*/*`. A page the extension has no host
  access to gets no chord.
- ADR-0011 and ADR-0017 take back Ctrl+W and Ctrl+T through
  `commands` the user assigns in `chrome://extensions/shortcuts`,
  and ADR-0012 ships unassigned the chords Chrome keeps for itself.
  Which keys a page or an extension can take is a property of the
  browser.
- ADR-0015 opens the uninstall survey with `runtime.setUninstallURL`,
  and ADR-0018 adds the tutorial to the toolbar icon's menu with
  `contextMenus` in the `action` context.

What Firefox provides for each, per MDN, Extension Workshop, the
Mozilla Add-ons blog, Bugzilla and playwright.dev:

- `world: "MAIN"` in `content_scripts` from Firefox 128 (MDN, Firefox
  128 release notes, bug 1736575). No source states a restriction on
  `run_at: "document_start"` or `all_frames` in that world.
- A manifest carrying both `background.scripts` and
  `background.service_worker` starts the background page from
  Firefox 121, which runs `scripts`; Chrome ignores `scripts` from
  Chrome 121 and runs the worker. MDN's `background` page recommends
  specifying both.
- From Firefox 127, host permissions in `host_permissions` and
  `content_scripts` show in the install prompt and are granted on
  install; new ones an update asks for are not shown (bug 1893232).
  The user can grant or revoke any host permission at any time.
  `permissions.contains` tells whether they are held, and
  `permissions.onRemoved` exists; no source says whether it fires on
  a revocation from about:addons.
- A `commands` entry on a key the browser uses can be declared, but
  its handler is not called when the key is pressed (MDN `commands`).
  Bug 1052569, a fixed meta bug, stops pages overriding core tab and
  window shortcuts; it proposes reserving Ctrl+T, Ctrl+W and Ctrl+N,
  and which of them the fix reserved is in no source read. A command may ship with no `suggested_key`, and
  the user assigns one under Manage Extension Shortcuts in
  about:addons.
- The `action` menu context exists in MV3 from Firefox 109.
  `runtime.setUninstallURL` exists from Firefox 47 and takes an
  `http` or `https` URL of up to 1023 characters.
- `data_collection_permissions` exists from Firefox 140 (Android 142).
  AMO requires it of every extension created from 2025-11-03. Its
  `required` list holds `none` or data categories, and
  `technicalAndInteraction` can only be optional. An extension that
  collects only optional data declares `"required": ["none"]`. The
  user turns optional collection on or off in the install prompt (for
  `technicalAndInteraction`) and in about:addons;
  `permissions.contains` and `permissions.request` take
  `data_collection`, and a `data_collection` key in
  `permissions.getAll()`'s answer detects the consent system at
  runtime. The add-on policies count as data transmission "any data
  that is collected, used, transferred, shared, or handled outside of
  the add-on or the local browser", and MDN describes
  `setUninstallURL` as a way to "do analytics, or implement surveys";
  no Mozilla source says whether an uninstall URL is collection. The
  survey URL carries the extension version in its query, and Firefox
  opens it whether or not the survey is answered.
- Playwright loads extensions only into Chromium launched with a
  persistent context. Firefox installs an
  unpacked, unsigned extension temporarily through WebDriver BiDi's
  `webExtension.install` from Firefox 138 (the command arrived in
  137), and `web-ext run` loads one into a temporary profile without
  driving it. Puppeteer's `browser.installExtension` (from 24.8)
  sends that command with the unpacked directory's path.
- Run on 2026-11-16 with Puppeteer 25.17.0 and Firefox 159.0.1,
  headless, on Windows, against the 0.0.10 `dist/` with this
  manifest: `installExtension` installs it; on a page served from
  127.0.0.1 the content script runs without a permission prompt, and
  Ctrl+A then Ctrl+K typed through `page.keyboard` empty the field,
  every keydown arriving with `isTrusted` true. Navigating to
  `moz-extension://<uuid>/options.html` is refused over BiDi ("not
  allowed in this context") and from page script ("Access ... denied")
  unless Firefox runs with `MOZ_REMOTE_ALLOW_SYSTEM_ACCESS=1`; with it,
  the page opens under the UUID pinned through the
  `extensions.webextensions.uuids` preference, its `browser.storage`
  answers, and the navigation never reports itself finished, at
  `domcontentloaded` or `load`. Neither a browser restart nor
  screenshots were tried.
- Further runs the same day, under the same conditions with that
  variable set:
  - Ctrl+T, Ctrl+N and Ctrl+W typed through `page.keyboard` reach
    the page as trusted keydowns, and no tab opens or closes. Input
    injected this way passes by Firefox's own shortcut handling, so
    it cannot show what Firefox does with those keys when a person
    presses them.
  - `permissions.getAll()` lists `*://*/*` and `<all_urls>` as
    origins. With `*://*/*` removed the content scripts still run;
    with both removed neither runs, and the field is left as typed.
    `permissions.request` then refuses to run outside a user input
    handler.
  - `commands.getAll()` lists both commands with an empty shortcut.
  - On uninstall Firefox opens the survey address in a new tab. With
    every proxy pointed at a closed local port, pages on 127.0.0.1
    still load and the tab shows an error page whose `u` parameter
    carries the requested address.
- MV3 needs `browser_specific_settings.gecko.id` both for AMO and for
  self-distribution; AMO assigns none and checks that it is unique.
  The ID is email-like (`@name.developer` recommended) or a GUID in
  braces. `web-ext sign` signs with AMO API keys, `--channel listed`
  submits for listing and review, and the first listed version needs
  `--amo-metadata`.

## Decision

- The oldest Firefox supported is 140, set as
  `browser_specific_settings.gecko.strict_min_version` `"140.0"`.
  `data_collection_permissions` is read from 140, and AMO requires
  it of every new extension, so an older Firefox would install the
  extension with its consent ignored. 140 also covers `world: "MAIN"`
  in `content_scripts`, which `pagehook.js` needs from 128.
- The extension ID is `@razorshell.shortarrow`, set as
  `browser_specific_settings.gecko.id`. Signing requires one and AMO
  assigns none; this is the `@extension-name.developer-name` form
  MDN recommends.
- The manifest declares `data_collection_permissions`
  `{ "required": ["none"] }`, and under Firefox's consent system,
  detected by a `data_collection` key in `permissions.getAll()`, the
  uninstall survey of ADR-0015 opens without the version prefilled.
  No Mozilla source says whether an uninstall URL carrying the
  version is collection, so the Firefox build sends none rather than
  leave the question to review; Chrome keeps the prefilled version.
- One `src/manifest.json` serves both browsers. Its `background`
  names `service.js` both as `service_worker`, which Chrome runs,
  and in `scripts`, which Firefox runs. Chrome refuses an MV3
  manifest carrying `scripts` before Chrome 121, so the manifest sets
  `minimum_chrome_version` `"121"`.
- `tests/firefox/`, run by `pnpm test:firefox`, tests the Firefox
  build end to end. Playwright's runner hosts the tests and
  Puppeteer drives Firefox through WebDriver BiDi. The suite checks
  only what differs in Firefox: that the manifest installs, that both
  content scripts start and a chord edits a field, the commands
  Firefox lists, what removing the host permissions leaves, and the
  survey address opened on uninstall. A behaviour the Chromium e2e
  suite already covers is not repeated there. The suite stays out of
  `pnpm check`; `MOZ_REMOTE_ALLOW_SYSTEM_ACCESS` is set only in the
  environment of the Firefox it launches; pnpm does not run
  Puppeteer's install script, and `test:firefox` downloads the
  Firefox that Puppeteer pins.
- The suite runs in its own `firefox` job of `ci.yml`, on
  ubuntu-latest, with `continue-on-error: true`, so a failure there
  does not fail the run. The flag comes off, making the job required,
  once the job has passed on five consecutive pushes to main; each
  run's duration is read from those runs before then. The suite
  waits on conditions only: the page's load event, and a reply from
  the content script to the focus query the background worker sends.
- That split is reconsidered when `src/` holds more than three
  Firefox-only branches, or when a bug seen only in Firefox reaches a
  release.

The questions below are open, and the record becomes Accepted only
when every one has an answer.

- What the user sees when the host permission is not granted or is
  withdrawn.
- Which reserved chords Firefox lets a page or an extension take,
  and so which of ADR-0011, ADR-0012 and ADR-0017's bindings ship
  for Firefox, and how. The Firefox suite cannot answer this, since
  its keys pass by the browser's shortcuts; a person pressing them
  can, and ADR-0019's check before a release has them pressed.
- Whether the build is listed on addons.mozilla.org, and how
  `release.yml` packages and signs it.

## Criteria

To be settled with the decision.

## Alternatives rejected

- A manifest per browser, written at build time: one file read by
  both browsers keeps the permissions, content scripts and commands
  that `test/manifest.test.ts` pins in one place, and each browser
  ignores the other's background key in the versions supported.
- Moving every Playwright suite to Puppeteer: it rewrites the e2e,
  visual and storybook specs, about 4,100 lines with 76 screenshot
  baselines, to reach one more browser.
- Leaving Firefox untested by automation: a regression only Firefox
  shows would surface only when someone tried the build by hand.

## Cost

To be settled with the decision.
