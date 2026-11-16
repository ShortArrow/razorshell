# ADR-0020: What a Firefox build of razorshell supports, and how it is built, tested and shipped

Status: Draft

## Context

razorshell is built, tested and shipped for Chrome only. `pnpm build`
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

## Decision

Not decided. Each question below is open, and the record becomes
Accepted only when every one has an answer.

- The oldest Firefox supported, which sets whether `world: "MAIN"`
  and the other APIs above are available.
- How one source produces both manifests: one manifest carrying
  both `background.service_worker` and `background.scripts`, or a
  manifest per browser written at build time.
- The extension ID, and the value of
  `data_collection_permissions` given ADR-0015's survey.
- What the user sees when the host permission is not granted or is
  withdrawn.
- Which reserved chords Firefox lets a page or an extension take,
  and so which of ADR-0011, ADR-0012 and ADR-0017's bindings ship
  for Firefox, and how.
- How the Firefox build is tested end to end, since Playwright loads
  extensions into Chromium only.
- Whether the build is listed on addons.mozilla.org, and how
  `release.yml` packages and signs it.

## Criteria

To be settled with the decision.

## Alternatives rejected

None yet.

## Cost

To be settled with the decision.
