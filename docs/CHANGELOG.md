# Changelog

Notable changes to Razorshell. The format is based on
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/).
Design rationale lives in [docs/decisions](decisions/README.md).

## [Unreleased]

### Changed

- The options page stylesheet is no longer built from class names in
  README.md, CLAUDE.md or docs/.
- With text selected, Ctrl+B and Ctrl+F collapse the selection to the
  edge they point at, as the arrow keys do, and Alt+B starts from its
  beginning, instead of stopping inside it. See
  [ADR-0021](decisions/0021-motion-from-a-selection.md).
- Requires Chrome 121 or later, the first to accept the manifest
  that also names a Firefox background script. See
  [ADR-0020](decisions/0020-firefox-support.md), "what a Firefox
  build of razorshell supports, and how it is built, tested and
  shipped".
- Japanese tooltips call a kill 切り取り, as the store listing does,
  and name a text field テキスト欄 throughout. The Japanese listing
  now says rules apply in order and the inspector checks only your
  own bindings.

### Fixed

- In a textarea, Alt+T looks for the two words on the caret's line
  only; a line with fewer than two words no longer swaps words across
  a line break.
- Ctrl+W and Ctrl+T during an IME composition leave the field alone,
  instead of deleting the text still being composed.
- Ctrl+F and Ctrl+B step over a whole emoji or other grapheme
  cluster, instead of parking the caret inside it.
- Inspecting a field shows its result even when a page answers the
  inspector with listener sources or chords of the wrong type; those
  entries are left out instead of stopping the result from appearing.
- Revert-line no longer records a password from a field the page
  switched to `type="password"` after focus and back to text, as
  ADR-0016 promised.

### Security

- Resolved the ten advisories `pnpm audit` listed, in cross-spawn,
  zod, ws, glob and minimatch; every one was in a development
  dependency, so the shipped extension was unaffected.
  Raised typescript-eslint to 8.74 and added an override pinning
  Storybook's docgen-typescript plugin at 0.9.1, which drops glob.
- Vite 7.3.8, past GHSA-p4f5-76q4-ffq7: a dev server listening beyond
  localhost, as Storybook's can, let another machine on the network
  read files and run code. Vite is a development dependency, so the
  shipped extension was unaffected.
- postcss-selector-parser 7.2.1, past GHSA-67xj-gfww-g738: a crafted
  selector parsed in quadratic time. Only the Tailwind typography
  plugin uses it, on the project's own CSS at build time, so nothing
  untrusted reached it.

## [0.0.10] - 2026-11-07

### Added

- A tutorial, opened from the toolbar icon's right-click menu, walks
  through Ctrl+A, Ctrl+E, Alt+B, Ctrl+K and Ctrl+Y one step at a time
  in a field of its own. A step passes when the chord leaves the field
  as shown; a step whose key is unassigned is named as skipped. The
  last screen shows whether Ctrl+W and Ctrl+T are assigned and opens
  Chrome's shortcuts page, then points to the options page's keymap,
  rich text and URL policy sections and opens it. The extension now
  asks for the
  `contextMenus` permission, which installs without a warning. See
  [ADR-0018](decisions/0018-tutorial.md), "a tutorial opens from the
  toolbar icon's menu and advances on the field state each chord
  produces".

## [0.0.9] - 2026-11-01

### Added

- Alt+\ deletes the spaces and tabs around the cursor, readline's
  delete-horizontal-space, in text fields and rich text editors. It
  stays off the kill ring.
- Alt+R puts back the value a text field held when it gained focus,
  readline's revert-line; in a textarea the whole value. A field still
  holding that value, a password field and rich text editors leave the
  key to the page. See [ADR-0016](decisions/0016-revert-line.md),
  "revert-line restores the value a field held when it gained focus".
- An assigned Ctrl+W or Ctrl+T works in rich text editors, where it
  used to do nothing. Ctrl+T swaps only two characters with the same
  formatting and otherwise changes nothing. See
  [ADR-0017](decisions/0017-reclaimed-chords-in-rich-text.md), "the
  reclaimed chords act in rich text editors, and Ctrl+T refuses to
  cross a formatting boundary".

### Changed

- The options page is restyled on Tailwind CSS 4 and daisyUI 5:
  flatter controls, a darker footer and new theme palettes.

### Fixed

- An assigned Ctrl+W or Ctrl+T in a field inside an open shadow root
  closed or opened a tab instead of editing the field.

## [0.0.8] - 2026-10-22

### Added

- After an uninstall, Chrome opens a short anonymous form asking why,
  with the version already filled in. Every question is optional and
  no sign-in is needed. See
  [ADR-0015](decisions/0015-anonymous-uninstall-survey.md).
- The options page footer links "Report a problem", "Request a
  binding" and "Ideas and questions" by name. A problem report opens
  the site form with the running version already filled in. The footer
  used to carry one unlabelled icon pointing at the issue list, and its
  icons were dark on a dark background.
- With rich text support off, the first chord pressed in a rich text
  editor shows a one-time hint that names the "Enable in rich text
  editors" setting. The key still goes to the page, and the hint does
  not come back. See [ADR-0014](decisions/0014-rich-text-hint.md).

### Changed

- The README states what stays inert in rich text editors, that kills
  never touch the clipboard, that open tabs keep the old keymap until
  reloaded after an update, the `beforeinput` limit, how to give one
  chord back to a site, and four more readline chords it does not
  implement.
- Word motions and kills follow readline's words: a run of letters,
  digits and combining marks. Alt+F, Alt+B, Alt+D, Alt+Backspace and
  the case and transpose operations now stop inside `foo-bar` and at
  each part of a URL, where they used to cross every non-blank run.
  Ctrl+W still kills back to whitespace, as readline's does. See
  [ADR-0013](decisions/0013-readline-word-boundaries.md).

## [0.0.7] - 2026-10-01

### Fixed

- An assigned Ctrl+W could close the tab while the user typed. The
  worker asks the tab whether a text field has focus, and every frame
  answered; on a page holding any iframe, the iframe's "nothing
  focused" usually won, so the chord fell back to closing the tab (or,
  for Ctrl+T, opening one). Only the frame that owns focus answers now.
- Accept line (Ctrl+J) in an input now takes the path Enter takes:
  the form's default button receives a click and the click submits,
  where it used to submit the form directly and skip that click, so a
  page submitting from its button's click handler saw nothing. A
  disabled default button, or two text fields with no submit button,
  leave the key to the browser, as Enter would do nothing there.

## [0.0.6] - 2026-09-23

### Added

- Three opt-in bindings that ship UNASSIGNED, because their readline
  chords are copy, downloads and open-file in the browser: kill whole
  field (suggested Ctrl+C) kills every line of the field onto the
  ring; accept line (Ctrl+J) submits the form from an input and inserts
  a newline in a textarea; open line (Ctrl+O) inserts a newline and
  keeps the caret before it. Press the row's rebind button and type
  the chord to take one; reset gives the browser key back. See
  [ADR-0012](decisions/0012-unassigned-keymap-entries.md).

### Changed

- The README is reorganised around what a reader does: install, the
  bindings by how they ship (bound, opt-in, assigned in Chrome, not
  implemented), the options page, the inspector and the limits. The
  planned table drops Ctrl+C, which the opt-in kill whole field now
  covers, and the rows that named no operation.
- The manifest asks for `storage` alone. `activeTab` and `scripting`
  were never called: the content script is declared in the manifest
  and the options page reads and writes storage, so both permissions
  bought nothing and widened what an install grants.

### Fixed

- The page hook could make a page's own `addEventListener` throw: a
  listener whose `toString` throws, or a Proxy around a function,
  broke on the source read the inspector keeps, and a null receiver
  raised a `WeakRef` error where the platform reads it as the window.
  The platform call now goes first and an unreadable source is kept
  as empty, which the inspector already reports as unanalyzable.
- A regex URL rule that repeats a repeating group, `(x+x+)+y` being
  the classic shape, could hang the frame it was tested against for
  as long as the tab lived. Such a pattern is now refused with its
  reason when it is typed and when an imported file carries it. A
  rule already in storage from an older version keeps matching and is
  flagged with the reason in the rules table. A repetition that ends
  on a fixed separator the inner quantifiers cannot match, as in
  `^https://(\w+\.)+example\.com/`, is accepted. A regex longer than
  512 characters is refused the same way; glob and exact patterns
  have no length cap.
- A chord with neither Ctrl nor Alt could be bound, so a bare `e`
  taken as a binding stole that letter from every field the extension
  watches, in every tab, with no way back except the options page.
  Shift does not rescue it, and `Enter`, `Tab`, `Backspace` and
  `Delete` count as typing. The capture now refuses such a chord
  beside its row without writing, and an import carrying one is
  rejected. `Home`, `F2` and the like stay bindable. A chord stored
  by an earlier version keeps working and is flagged with the reason
  in the keymap table; Export names it until the row is reset or
  rebound.
- The content script no longer answers a page asking for its state.
  The `razorshell-status` event told any script on the page whether
  razorshell was enabled there and whether contenteditable was opted
  in, which nothing but the test page used and which let a page
  fingerprint the install.
- The page hook held every element the page ever put a keydown
  listener on, keeping it and its subtree alive for the life of the
  document. Targets and listeners are now held through `WeakRef`, and
  a `FinalizationRegistry` drops the record once the target is
  collected; a `{ once: true }` listener drops out of the inspector's
  report after it fires.
- A page could not take its own keydown listeners back out while the
  extension was loaded: the page hook wrapped what `addEventListener`
  received but left `removeEventListener` looking for the unwrapped
  function, so a listener the page believed gone kept running until
  reload. A site that cancels Ctrl+V only while a dialog is open lost
  paste for good once the dialog closed. Removal now finds the wrapper,
  and the inspector's listener count follows it.

## [0.0.5] - 2026-09-05

### Added

- A kill ring. Ctrl+K and Ctrl+U put what they delete on it,
  consecutive kills at one caret joining into a single entry in
  readline's order, and Ctrl+Y yanks the newest entry back. Alt+Y
  straight after a yank rotates to the entry before it.
- The ring is per frame, holds ten plain-text entries, and is never
  persisted; it clears when the URL policy denies the frame, and a
  kill in a password field is not stored. See
  [ADR-0010](decisions/0010-kill-ring.md).
- Ctrl+Y shadows the browser's redo on Windows and Linux only while
  the ring has something to paste; on an empty ring the key reaches
  the browser untouched.
- Alt+D and Alt+Backspace kill a word forward and backward. Both go on
  the ring and chain with the line kills.
- Ctrl+D and Ctrl+H delete one character forward and backward, off the
  ring. A grapheme goes whole: an emoji built from a surrogate pair or
  joined by zero-width joiners leaves in one press.
- Ctrl+/ and Ctrl+Shift+_ both undo through the field's own history.
- While a text field has focus, Alt+Backspace shadows Windows' undo
  alias (Ctrl+Z is untouched), Ctrl+D the bookmark shortcut and Ctrl+H
  the history shortcut.
- Alt+U, Alt+L and Alt+C recase the word ahead of the caret and leave
  the caret at its end; Alt+T swaps the word before the caret with the
  one after it. All four measure from the caret as readline does,
  write through the field's undo history, and skip the write when the
  word is already in the target case. Casing is locale-insensitive.
- Ctrl+W (unix-word-rubout) and Ctrl+T (transpose-chars) ship as
  UNASSIGNED commands; assigning them once in
  chrome://extensions/shortcuts makes them reach the extension while a
  text field has focus. Outside one the tab still closes and a tab
  still opens. See
  [ADR-0011](decisions/0011-reclaimed-reserved-chords.md).
- The rubout goes on the kill ring and chains with the other backward
  kills; transpose swaps whole graphemes through the field's undo
  history and stays off the ring.
- The keymap table lists the two as rows showing what
  `chrome.commands.getAll()` reports: grayed with an Assign button
  onto the shortcuts page while unassigned, the real chord once
  assigned, re-read whenever the page regains focus.

### Changed

- Ctrl+K at the end of a line now kills the newline and joins the next
  line onto it, where 0.0.4 did nothing there. At the end of the field
  the region is still empty and the key still does nothing.

### Fixed

- `cursor.getTopOfWord` no longer loops forever when nothing but
  separators sits behind the caret. Alt+B hid it by clamping the bad
  offset.

## [0.0.4] - 2026-08-27

### Fixed

- Ctrl+K and Ctrl+U delete through the browser instead of assigning
  `value`, so a kill lands on the field's own undo stack and fires
  the `input` event a page listener needs. Where `execCommand` is
  unavailable the old splice still runs, without those two
  properties.
- A kill with an empty region — Ctrl+K at the end of a line — now
  does nothing at all rather than deleting the character behind the
  caret, and a readonly or disabled field is left untouched.
- Meta never matches a chord, so Cmd+K no longer reaches the Ctrl+K
  binding.
- The README no longer promises the `Esc`,`f` two-stroke forms;
  nothing implements them. They stay a candidate feature, not a
  documented one.

### Changed

- The assurance case now states its platform contract: A8 assumes
  Windows/Linux with a layout that reports plain letters for
  Alt+letter chords, macOS and AltGr layouts and fullscreen move to
  the boundary, and new records freeze what an adversarial review of
  the v0.0.4 plan measured — kills are unrecoverable today, what
  execCommand does and does not do, and why accelerator interception
  can only ever be verified in a real browser.
- Every shipped PNG — the four extension icons and the README banner
  — regenerates from its committed SVG source through the asset
  generator, and image/promotion.svg is written from the same
  palette and typography as the promo tiles, so no image depends on
  a manual export and the store art cannot drift from the tiles. The
  README demo media are centered.

## [0.0.3] - 2026-08-16

### Added

- A Sample button beside Export downloads config.sample.json, round-
  tripped through the importer so the file it hands out is one Apply
  accepts by construction.
- The theme toggle sits centered at the top of the options page.
- URL rules: each rule pairs a pattern (exact, glob or regex) with an
  allow or deny action. Rules apply in list order and unmatched pages
  follow a configurable default action (ADR-0001). The options page
  edits and reorders them; changes reach open tabs without a reload.
  Glob `*` and `?` stay inside one path segment, `**` crosses `/`
  (ADR-0002).
- The options test area shows the last keydown — the chord, whether
  the extension handled it, the event code — and the selection range
  of each test field.
- Keybindings can be rebound from the options page: each row shows
  the default and current chord, captures a new one on "rebind", and
  resets per row or all at once. A chord already held by another row
  is rejected with that row named (ADR-0004). Changes reach open
  tabs immediately, and a key match now runs only the first matching
  binding.
- The toolbar icon shows an "off" badge on tabs where the URL policy
  disables the keybindings, so the extension's own state is visible
  next to Chrome's site-access indicator. The two stay separate
  layers: Chrome decides whether the content script is injected at
  all, the policy decides whether an injected script acts.
- The dormant Lua section left over from the abandoned init.lua plan
  is gone from the options page.
- axe is now fully conclusive with nothing exempted: the select
  arrow is a real icon instead of the daisyUI background gradient,
  and tooltip bubbles exist in the DOM only while shown, so every
  background computes. That exposed dark-theme contrast failures on
  dimmed helper text that no gate had ever checked — the a11y run
  only exercised light — which are fixed, and the screenshot suite
  now asserts zero violations in both themes with only page-level
  structure rules set aside as inapplicable to lone components.
- The axe "needs review" backlog is resolved and guarded: an empty
  rule table shows a "no rules" row so header association is
  decidable, the page-level skip-link rule is off for component
  stories, and a budget assertion fails the suite if any
  inconclusive result appears beyond the two causes axe cannot
  compute — daisyUI's gradient select arrow and tooltip pseudo
  content, both contrast-verified by hand.
- The failure paths have their own coverage: stories drive a refused
  storage write, an empty pattern, the probe's default-action badge,
  a keymap conflict corrected afterwards, staging a config file and
  a browser reporting no languages, while the end-to-end suite
  checks that a denied SPA route flips the toolbar badge and that
  the extension recovers after each rejected input.
- docs/assurance.md states the claim the suites support — property,
  assumptions, boundary, acceptance criterion — and lists what
  remains unassured. The claim-to-test mapping lives in the suites
  as `@C1.x` tags, and a gate test fails when a sub-claim has no
  tagged evidence or a tag names a dropped claim, so the document
  and the suites cannot drift apart silently.
- The GUI-to-storage contract is exercised against the real
  extension: URL rules are added, reordered and deleted through the
  options page with the stored policy and the content script checked
  after each step, reset-all is proven to unbind the chord in an
  open tab, a failing import is shown to apply none of its keys in
  real Chrome, and every export re-parses through the importer. The
  chrome mock behind the stories now clones values, keeps local and
  sync apart and omits unstored keys, like the real API.
- Six more story scenarios close the review's coverage gaps:
  switching the language, a handled chord in the test area, removing
  a rule, a rejected regex pattern, the inspect-mode hint, and a
  two-modifier override — the last of these exposed and fixed one
  more low-contrast text.
- Stories run as tests: the Storybook vitest addon executes every
  story in a real Chromium alongside the unit suite, play functions
  drive interactions (adding a rule, rebinding by keyboard, the rich
  text toggle persisting), and axe accessibility checks fail the run
  on violations. The audit fixed missing accessible names on selects
  and icon buttons, empty table headers, low-contrast helper text,
  and a success badge pairing that sat at 4.24:1 against the 4.5:1
  requirement.
- Storybook covers the options page components: thirteen stories
  with an in-memory chrome mock, each pinned by a screenshot
  comparison, and the story build compiles in CI.
- The end-to-end suite lives in tests/e2e (30 Playwright tests
  covering the content script, options page, live policy and keymap
  propagation, SPA navigation, legacy-key migration and
  restart persistence) and runs in CI on every push and before every
  release; releases previously shipped with only unit tests, lint
  and a build.
- Settings export and import: a Config section downloads every
  setting as versioned JSON and applies a pasted or chosen file back,
  validating it with the failing field named (ADR-0008 records why
  this replaced the init.lua plan). config.sample.json in the
  repository shows the format and is kept valid by a test.
- Rich text editor support, off by default (ADR-0005): a toggle on
  the options page applies the keybindings inside contenteditable
  editors, with Ctrl+a/e/k/u working on the visual line. Editors and
  fields inside open shadow roots are reached as well. The inspector
  can probe editable targets when the toggle is on.
- Conflict inspector: clicking the extension icon puts the page in
  inspect mode; clicking a text field reports, as an in-page toast
  and in the console, which of the current bindings the page already
  handles. Nothing is dispatched (ADR-0006): handler code recorded
  by a first-party page hook is analyzed statically, listeners that
  resist analysis are counted openly, and a binding becomes a
  confirmed conflict once the page is seen cancelling it during real
  typing. The content script also ignores untrusted synthetic key
  events.
- A URL tester above the rule list: type a URL and the first rule it
  hits is highlighted, with the resulting action shown as a badge —
  including when only the default action applies.
- Tooltips on the options page controls — default policy, match
  type, rule action, rule ordering, language select, test area — in
  all eleven locales.
- The options page language can be overridden from a select listing
  the eleven packaged locales, with "auto" following the browser as
  before. The current effective language is shown next to it. The
  extension name and description stay in the browser language; Chrome
  resolves those itself.

### Changed

- A promise in src/ must be awaited, handled or explicitly `void`-ed:
  type-aware `no-floating-promises` now guards the discipline the
  swallowed-save-failure fixes established, `pnpm check` bundles
  typecheck, lint and the vitest suites into one command, and
  CLAUDE.md records the commands, test structure and conventions an
  agent session needs.
- Store assets generate from the repository: `node promo/generate.mjs`
  renders the two promo tiles from the mascot, five 1280x800 JPEG
  screenshots from the real extension with a branded caption band,
  the README demo GIF (gifenc, no ffmpeg), and a 960x600 webm demo
  kept in the repository. The README opens with the GIF and links
  the video.
- Double execution has its canary: every earlier key assertion used
  idempotent operations, so a duplicated keydown handler would have
  passed the whole suite. Alt+f — one word per press — now runs once
  after heavy settings churn, after options-page remounts, after SPA
  navigations and after an abandoned rebind capture, and must land
  exactly one word in. The badge and policy are also proven per tab
  with two tabs open, and repeated inspector clicks keep a single
  toast.
- Three assurance residuals became tests, and one became a product
  fix: real Chrome was measured to fire no storage change event for
  a redundant write (the story mock now mirrors that), all eleven
  locales are driven through the language select against their
  packaged strings with the dictionary-fetch fallback pinned in
  unit tests, and the storage subscriptions — which could never be
  released and grew with every options-page remount — now return an
  unsubscribe that the components call on unmount, held by contract
  tests. Wiring those subscriptions also made the url, rich text and
  language sections follow storage changes they previously ignored
  until a reload.
- Two more silent gaps have gates: every story in the Storybook
  build must be screenshot-captured or listed as excluded with the
  rendering it repeats, and every `getMessage` key in src/ must
  exist in the packaged locales — a missing key rendered as blank
  text without failing anything.
- Options page strings outside tooltips are English literals; only
  tooltips (and the extension description) localize (ADR-0007). Six
  message keys leave all eleven locales.
- The keymap list is a compact table instead of a stack of rows, and
  its tooltips open upward.

### Fixed

- Save failures no longer pass unnoticed. The keymap, theme, rich
  text and language controls each showed the new value and dropped
  whatever storage said; now the write is awaited, a refusal is
  shown beside the control, and the view rolls back to what storage
  kept (ADR-0009). The keymap store likewise updates its cached
  overrides only once the write lands, so a refused rebind no longer
  drives open tabs from memory the next reload discards.
- A refused URL rule edit resyncs without migrating: the reload it
  ran could itself write the legacy `urls` migration, which fails
  for the same reason the save did and replaced the message the user
  needed to read.
- Export validates before it downloads. Storage can hold values an
  older version or an external writer left, and a file our own
  import refuses is worse than no file; the offending field is now
  named instead.
- Import rejects overrides naming a keymap id that does not exist,
  and a chord whose key is the empty string — the first silently did
  nothing, the second bound a chord no key press can produce.
- Only `sync` writes are accepted. The four storage listeners read
  any area, so a `local` or `managed` write under the same key
  changed the policy, keymap, language or rich text opt-in.
- A config file staged and then edited by hand no longer keeps the
  file name beside text it no longer describes; a file over 1 MiB is
  refused before it is read, and an unreadable one says so.
- A URL rule edit that storage refuses no longer leaves the table
  showing the unsaved change: the list reloads from what storage
  kept and the failure is shown next to it. An empty pattern is
  rejected before it reaches the list — under glob and regex it
  would match every URL.
- Alt+f no longer jumps across newlines and tabs: end-of-word motion
  treated only spaces as separators. Fourteen hardening tests pin the
  behaviors a mutation review found unconstrained, among them glob
  `?` staying inside a segment, multi-modifier handler analysis, the
  page keeping chords razorshell has no editable counterpart for, and
  the rich text opt-in defaulting off.
- Same-document navigations (pushState, replaceState, popstate,
  hashchange) re-evaluate the URL policy, so a single-page app moving
  onto a denied path disables the keybindings without a reload.
- The legacy "urls" storage key migrates only from the top frame;
  every subframe used to run the migration concurrently.
- The Chinese locale directory is zh_CN, the code Chrome actually
  resolves; it was shipped as "cn", which no browser UI language
  maps to.
- The README keymap table now lists only the implemented bindings —
  it promised over twenty shortcuts while eight exist — and a test
  keeps the table equal to the code; the rest moved to a planned
  section.
- `email` inputs were dead keys since 0.0.1: the selection API does
  not apply to that type, so every operation threw after
  preventDefault had already suppressed the native action. `email`
  leaves the target list, restoring native behavior; `password`,
  where the selection API works, joins it. `number` stays out for
  the same platform reason.
- The theme toggle now persists: the choice is stored and reapplied
  when the options page opens, instead of resetting on every reload.
- The handled badge follows the selected theme's accent color;
  allow/deny badges keep the theme's semantic success/error colors,
  which carry the permit/block polarity.
- success/error now follow primary's lightness exactly per theme
  (backgrounds oklch L49 in light and L66 in dark, content L90 and
  L13), differing only in hue. The defaults used one palette for
  both themes with black text on each. The packaged CSS also drops
  from 32 themes to the two the toggle offers.
- Nine of the eleven locales carried only the extension name; the
  description and the keymap descriptions are now translated in all
  of them, and a test keeps the locale files key-identical.
- The options test area ran every matched keybinding twice. Key
  handling moved to a module without the content script's document
  listener; both entry points import it.
- The options page title image never rendered on Windows checkouts:
  the file was a git symlink, which Git for Windows materializes as a
  text file that holds the link target. The artwork is now a regular
  file at image/razorshell.svg, and the packaged images/ directory
  carries only the files the manifest and options page reference.
- Keymap tooltips open above the row; tooltip-left clipped at the
  viewport edge in narrow layouts.

## [0.0.2] - 2026-08-14

### Fixed

- Keybindings never ran: the content script was emitted as an ES
  module, and Chrome executes content scripts as classic scripts, so
  its top-level `export` was a SyntaxError (ADR-0003).
- Removed the `_execute_action` command suggesting the reserved
  shortcut `Ctrl+W`, along with the invalid `"commands"` permission
  entry.

### Added

- `textarea` support: Ctrl+a / Ctrl+e / Ctrl+k / Ctrl+u act on the
  current line.
- Text fields rendered after page load are covered, through one
  delegated listener on the document.
- Inputs inside iframes are covered (`all_frames: true`).
- `testtarget.html` shows each field's selection range and the last
  keydown for manual checks.
- Pushing a `v*` tag runs tests, lint and build, then attaches the
  packaged zip to a GitHub Release.

### Security

- Resolved all 51 open dependency advisories; every one was in a
  development dependency, so the shipped extension was unaffected.
  Vite 7, Vitest 3, ESLint 9 with typescript-eslint 8, and a `yaml`
  override for the Tailwind 3 chain.

### Changed

- `deploy.sh` stops at the first failure instead of packaging a stale
  `dist/`.

## [0.0.1]

- Initial release: bash/readline-style keyboard shortcuts for
  single-line text inputs, options page, 11 locales.
