# Assurance case

What the test suites assure, under which assumptions, up to which
boundary, and what risk remains. The suites hold every claim they
can express; this file holds the remainder — the claim and its
conditions, the hazard inventory, the out-of-scope line, frozen
measurement records, and residual risk. The claim-to-test mapping
lives in the suites as tags and is checked by a test, not repeated
here.

## Claim

C1: On a Chromium-based browser that loads unpacked MV3 extensions,
under assumptions A1–A8, razorshell's keybindings act on editable
fields exactly where the URL policy allows, and every setting changed
on the options page is written to `chrome.storage.sync`, takes effect
in open tabs without a reload, survives a browser restart, and
reports any write the browser refuses.

Acceptance criterion: every test tagged with a sub-claim (see
Traceability) passes in CI (`.github/workflows/ci.yml`, jobs `check` and `snapshots`) on
the commit under assessment.

## Assumptions

| # | Premise |
|---|---|
| A1 | The browser is Chromium-based and accepts `--load-extension` (Playwright Chromium in the suites; branded Chrome Stable/Beta 137+ removed the flag) |
| A2 | The page admits content scripts (`chrome://` pages and the Web Store do not) |
| A3 | Key events come from real user input; untrusted synthetic events are ignored by design, not handled |
| A4 | Writes stay inside the sync quotas: 8 KB per item, 100 KB total, and Chrome's write-rate limits |
| A5 | No other code writes this extension's `sync` keys |
| A6 | Editable fields are `input` of type text, search, url, tel or password, `textarea`, and — behind the opt-in — `contenteditable`, including open shadow roots and same-process iframes |
| A7 | For the `auto` language setting, the browser UI language is one the packaged locales cover (see R2) |
| A8 | The OS is Windows or Linux and the keyboard layout reports the plain letter in `event.key` for Alt+letter chords, with the browser window not in fullscreen. macOS is outside this assumption: Option composes glyphs (`event.key` is `"ƒ"` for Option+F), so the shipped Alt bindings never match there, and the Command modifier is not part of the chord model |

## Boundary

Nothing is claimed about:

- the Google-account sync transport: the suites exercise
  `storage.sync` as persistence inside one profile, and a cross-device
  merge is never run;
- branded Chrome Stable and Beta 137 and later, which removed the
  `--load-extension` flag the suites launch with (A1);
- browser or OS crashes;
- interference from other extensions;
- macOS in its entirety (A8);
- keyboard layouts whose AltGr raises both `ctrlKey` and `altKey`;
- fullscreen windows, where Chrome's reserved-shortcut set inverts;
- the Storybook dev preview during manual story-to-story navigation.
  The preview reloads itself when a play function outlives a
  navigation; assurance rests on the vitest and CI runs, not on the
  panel.

Fields the extension cannot reach — closed shadow roots, `email` and
`number` inputs — are not out of scope but a claim of their own: C1.11
says they keep their native behavior.

## Hazards the suites are built against

- A write refused by storage while the GUI already shows the new
  value.
- An import applying some keys and not others.
- A rejected input dirtying storage.
- A policy change not reaching an open tab.
- The story-layer chrome mock diverging from the real API.
- An exported file the importer refuses.
- A rendering readable in one theme only.
- A page listener the page can no longer remove because the hook
  wrapped it.
- A shared settings file carrying a catastrophic regex or a
  typing-key chord.

## Sub-claims

| Id | Property |
|---|---|
| C1.1 | Keybindings move the caret and selection as documented, in inputs, textareas, opt-in contenteditable, open shadow roots, iframes and dynamically added fields, and the opt-in itself reaches storage and open tabs |
| C1.2 | Untrusted synthetic events and IME composition never trigger a binding |
| C1.3 | URL rules apply first-match with the default action as fallback, and editing them through the real GUI — add, reorder, default-action change, delete — lands in real storage and flips the open tab's behavior and badge |
| C1.4 | Same-document navigations re-evaluate the policy |
| C1.5 | A rebind reaches storage in full chord form, open tabs, and a restarted browser; a conflict is refused without touching storage; a chord that would shadow typing — a bare `e`, with or without Shift, and the editing keys — is refused the same way, at the capture and at the importer, and one stored by an earlier version keeps working and is flagged on its row, with Export naming it until the row is reset or rebound; per-row reset clears only its row; reset-all empties storage and unbinds the chord in an open tab |
| C1.6 | An import is atomic: a refused write applies none of its keys, in the mock and in real Chrome |
| C1.7 | Malformed or invalid input is rejected with the reason, leaves storage identical, and a corrected apply then succeeds; a regex pattern that repeats a repeating group, `(x+x+)+y` in its classic shape, unless each repetition ends on a fixed separator, or a regex over 512 characters, is refused when typed and when imported; one already in storage is flagged in the rules table, not disabled |
| C1.8 | Every export re-parses through the importer |
| C1.9 | A refused write is shown beside the control and the view rolls back to what storage kept, in every settings section |
| C1.10 | The options page renders both themes with zero axe violations and zero undecided results |
| C1.11 | Fields the extension cannot reach — closed shadow roots, `email` inputs — keep their native behavior instead of dying half-handled |
| C1.12 | The language override resolves every packaged locale's tooltips, and a failed dictionary fetch falls back to the browser's own messages |
| C1.13 | A binding runs exactly once per keypress — settings churn, options-page remounts, same-document navigations and an abandoned rebind capture leave no duplicate or stale key handler behind — and the page's own keydown listeners stay removable through `removeEventListener` despite the page hook wrapping them |
| C1.14 | A kill is undoable, fires one input event the page can see, does nothing at the end of the value where the region is empty, and leaves readonly fields alone |
| C1.15 | Killed text lands on a frame-local ring: chained kills concatenate in readline order, Ctrl+Y yanks the newest entry, Alt+Y rotates with verified replacement, a password kill is never stored, and an empty-ring Ctrl+Y leaves the native key untouched |
| C1.16 | Word motions and kills stop at readline's word boundaries (letters, digits and combining marks) while Ctrl+W keeps whitespace, word kills join the ring, character deletes remove whole graphemes and Alt+\ the spaces and tabs around the caret without touching it, Alt+R restores the whole value a field held at focus through the native history while an unchanged or password field keeps the key, and both undo chords reach the native history |
| C1.17 | Case operations recase exactly one word and land at its end, transpose-words drags the earlier word past the later, and Ctrl+K at a line end kills the newline joining the lines |
| C1.18 | The reclaimed chords route by focus, and only the frame that owns focus answers, so a page holding an iframe routes the same as one without: assigned Ctrl+W rubs out a whitespace word inside a field and still closes the tab outside one, Ctrl+T transposes graphemes inside and still opens a tab outside; with the rich text opt-in on both act in a contenteditable root, where Ctrl+T swaps only within one text node and otherwise leaves the root unchanged and opens no tab — interception itself rests on the recorded manual measurement. The keymap table carries a row per chord that reads its binding from `chrome.commands`, grays an unassigned one, and reaches Chrome's shortcuts page, which a link cannot |
| C1.19 | The opt-in entries ship unassigned: they match no keystroke, take no part in conflict detection, render grayed with `—` as current, bind through the row's capture and reach the content script, and return to unassigned on reset; kill whole field empties the field onto the ring, accept line takes Enter's implicit-submission path in an input (the default button's click, then submit, and nothing where Enter would do nothing) and breaks a textarea line, open line breaks the line and keeps the caret before it |
| C1.20 | With the rich text opt-in off, the first bound chord with a rich text counterpart pressed in a contenteditable root shows a one-time hint naming the setting, the key still reaches the page, and the hint does not return once recorded in `local` storage |
| C1.21 | The toolbar icon's menu opens the tutorial, which walks the keymap's assigned steps in order, names each skipped step and why, celebrates once as the last passes (none under reduced motion), and keeps the field showing what that step left |

## Traceability

The tests are the evidence, and they carry the mapping themselves: a
test or story supporting a sub-claim is tagged `@C1.x` — in its title
for Playwright and vitest, in its `tags` array for stories, at file
level where one spec generates its tests. This file does not repeat
the mapping; `test/assurance.test.ts` reads the sub-claim ids from
the table above, scans the suites for tags, and fails when a claim
has no tagged evidence or a tag names a claim that no longer exists.
`rg "@C1\." test tests src` prints the current matrix.

Suite commands: `pnpm test` (unit + stories), `pnpm test:e2e` (real
extension in Playwright Chromium), `pnpm test:storybook`
(screenshots and axe, both themes, win32 baselines).

The stories run against an in-memory chrome mock that structured-
clones values, keeps `local` and `sync` as separate areas, and omits
unstored keys from string-form `get`, matching the real API on every
point a divergence was found. What the mock is known not to settle
is listed under residual risk.

## Measurement records

Frozen observations; each holds only for its date.

- 2026-08-16, mutation check: replacing per-row reset with reset-all
  turned the ResetRow story red; rewriting the import into per-key
  writes turned C1.6's e2e test red in real Chrome. Both reverted.
- 2026-08-16, further deliberate-violation checks, all reverted after
  going red: the traceability gate in both directions (a removed tag,
  a fabricated tag), the locale sweep against the wrong locale's
  strings, the dictionary fallback blanked, one store's unsubscribe
  made a no-op, a bare storage `set` against the floating-promises
  rule, and a story dropped from the screenshot lists. Tests outside
  these records keep R4 open.
- 2026-08-16, real Chrome fires no `storage.onChanged` for a write
  whose value serializes to what the key already holds — measured
  counts 1/1/1 across an initial write, an identical rewrite and a
  deep-equal fresh object, reproduced twice. A redundant write cannot
  be used to wake listeners. The chrome mock mirrors this.
- 2026-08-16, Ctrl+Shift+9 under Playwright's `press` reports
  `KeyboardEvent.key === "9"`, not `"("` — the stored-chord
  assertions depend on this.
- 2026-08-17, the kill operations destroy their text unrecoverably:
  in Playwright Chromium with the built extension, type, Ctrl+A,
  Ctrl+K, then Ctrl+Z leaves the field empty, while a native
  deletion (Shift+Home, Delete) in the same field undoes normally.
  Direct `.value` assignment clears the field's undo stack and fires
  no input event. (Superseded as of C1.14: the kill now runs through
  `execCommand`. The record stands as what was measured that day.)
- 2026-08-20, `document.execCommand` `insertText` and `delete` work
  on `input` and `textarea`: they fire `input` events with proper
  `inputType`s (`insertText`, `deleteContentBackward`,
  `historyUndo`) and the deletion undoes. With an EMPTY selection,
  `delete` acts as Backspace and removes one character — any rework
  built on it must not call it with an empty kill region.
- 2026-08-20, CDP-injected keys never reach Chrome's browser-
  accelerator handling on Windows and Linux (the native-event
  builder exists only for mac/ios, so injected events carry
  `skip_if_unhandled`), so whether a page handler can cancel a
  browser accelerator such as Alt+D is outside what this harness can
  ever test; the existing green runs for Ctrl+U and Alt+F prove
  nothing about interception, only real-browser use does.
- 2026-08-27, mutation panel over the kill ring, run before and after
  the yank-pop remediation. M1, the password kill stored anyway:
  red in three unit tests. M2, the yank-pop text check forced true:
  ALL GREEN before this remediation — no test in any suite could see
  a stale record replaced, which is what the page-rewrite e2e test
  now covers. M3, the ring keeping password text: red only in the
  e2e test that surfaces the secret into a visible field; no unit
  test distinguished it. M4, the empty-ring Ctrl+Y cancelled anyway:
  red on the pass-through assertion alone. M5, the deny path leaving
  the ring intact: red on the deny test alone. Each mutation was
  reverted and the revert confirmed by `git status`.
  Detection outside e2e exists for M1 only; M2 through M5 are held by
  the e2e suite, so a green unit run is not evidence for them.
- 2026-08-27, sensitivity of the three tests added by that
  remediation, each planted and reverted: the M2 mutation replanted
  turns the page-rewrite e2e red; dropping the caret condition from
  `canYankPop` turns the typing-after-yank e2e and two unit cases
  (U-y4, U-y5) red; dropping `clearYankRecord` from the deny path
  turns the deny e2e red. The weak element references in
  `killring.ts` and `yank.ts` have NO behavioral test — garbage
  collection cannot be forced from a test, so no assertion can tell a
  weak reference from a strong one, and that fix rests on reading.
- 2026-09-05, a reserved chord can be reclaimed through the commands
  API: in a real Chrome, chrome://extensions/shortcuts accepted a
  manual `Ctrl+W` assignment for an extension command, and with a
  text field focused the chord reached the command instead of
  closing the tab (experiments/commands-probe, maintainer-observed,
  badge evidence). The harness cannot reproduce this — CDP keys skip
  the accelerator path — so it stays a manually measured fact.
- 2026-09-05, `event.key` for the chords v0.0.5 adds, read off
  `keydown` on a focused text input in Playwright Chromium
  (`channel: "chromium"`, headless): Alt+Backspace reports
  `"Backspace"` with `altKey` true and `shiftKey` false; Ctrl held
  while Shift+Minus is struck reports `key: "_"`, `code: "Minus"`,
  `ctrlKey` and `shiftKey` both true; Ctrl+Slash reports `key: "/"`,
  `code: "Slash"`, `shiftKey` false. Playwright's `press("Control+_")`
  shorthand disagrees with the keyboard: it fabricates `_` with
  `shiftKey` FALSE, which no physical layout produces, so the e2e
  tests press that chord in its down/up form. The bindings and
  test/undochords.test.ts rest on these values.
- 2026-09-05, the kill chain compared the wrong pair of caret
  positions, and had done so since the ring shipped. `isSamePlace`
  tested the previous kill's `caretAfter` against the new kill's
  `caretAfter` — whether both kills END in one place — where the
  question is whether the new kill BEGINS where the last one ended.
  A forward kill leaves the caret where it found it, so the two
  numbers coincide and every forward case passed; a backward kill
  pulls the caret left, so two of them could never match. Measured on
  the shipped build: Alt+Backspace twice from the end of
  "one two three" then Ctrl+Y returned "two " instead of
  "two three". Invisible until now because C-u twice kills an empty
  region the second time (nothing is recorded) and C-u then C-k at one
  caret has both kills reporting the same number by accident. Fixed by
  adding `caretBefore` to `KillRecord` and comparing it against the
  chain's `caretAfter`.
- 2026-09-05, sensitivity of the C1.16 evidence, planted and
  reverted: rebinding `undo_slash` off `/` turns the Ctrl+slash e2e
  test red with `received ""` — the field stays killed — so that test
  observes the binding rather than a native chord doing the work. The
  pre-batch build was also run against the new e2e block before the
  implementation landed: the M-d round trip failed with
  `expected "hello ", received "hello world"`, Alt+d having done
  nothing.
- 2026-09-05, `cursor.getTopOfWord` did not terminate for a caret with
  only separators behind it (`" "` at 1, `"  hello"` at 2): both of
  its backward loops ran below index 0, where `isStartOfWord` reads
  `text[-1]` as `undefined` and never reports a boundary. Alt+b
  tolerated it — a caret motion clamps a bad offset — so it surfaced
  only when the backward word kill tried to build a region from the
  result. Guarded at 0 and pinned under a deadline in
  test/topofword.test.ts, because a regression hangs the runner
  instead of failing an assertion.
- 2026-09-05, razorshell's `backward_kill_word` and the new
  `unix_word_rubout` are extensionally EQUAL, where readline's C-w and
  M-DEL are not. Readline delimits M-DEL with `rl_alphabetic`
  (isalnum) and C-w with whitespace, so `"foo bar-baz|"` separates
  them there; razorshell's word kill follows its own Alt+b motion
  (`cursor.getTopOfWord`), whose separator set is space, tab, newline
  and carriage return — the rubout's own boundary. An exhaustive
  search over every string up to length six on `{a, space, newline}`
  found no caret at which the two regions differ. The rubout is still
  defined in its own module rather than aliased, so that moving
  `getTopOfWord` to readline's boundary cannot silently drag it along;
  test/reclaimedregion.test.ts asserts the equality so that such a
  move goes red.
- 2026-09-05, a module shared between the options bundle and the
  service worker silently disables the worker. Importing
  `commandroute.ts` from `browserchords.ts` (options) made Vite emit
  `dist/commandroute.js` and rewrite `service.js` to `import` it; the
  manifest registers the worker with no `"type": "module"`, so it
  registered NO listeners. Observed as the toolbar badge never
  updating while the content script still reported `enabled: false`
  correctly and `chrome.action.setBadgeText` worked when called
  directly in the worker — three e2e badge assertions went red with
  no error anywhere. Fixed by duplicating the two command-name
  strings and pinning them from a test instead; `dist/service.js` and
  `dist/content.js` hash identically to the pre-change build.
- 2026-09-09, the page hook made every page keydown listener
  unremovable. Counted in Playwright Chromium with the built
  extension: a listener registered on `document`, a `handleEvent`
  object and a capture listener on an input each kept firing after
  `removeEventListener` — invocations rose by one per press — while
  the same probe without the extension stopped at the count before
  removal. `once: true` was unaffected, since the platform removes the
  wrapper itself. Cause: `addEventListener` was patched to register a
  wrapper and `removeEventListener` was not, so the page's reference
  matched nothing. A user-visible form: a page cancelling Ctrl+V only
  while a dialog is open kept cancelling it after the dialog closed,
  until reload.
- 2026-10-01, the reclaimed-chord focus query was answered by every
  frame and the first answer won. In Playwright Chromium with the
  built extension, a text field focused in the top frame of a page
  holding one same-origin iframe was reported unfocused on 20 of 20
  queries (on a page without the iframe, 20 of 20 focused), so an
  assigned Ctrl+W would have closed the tab mid-typing. After the fix
  the same probe read 20 of 20 focused with the field in either frame,
  and 0 of 20 with nothing focused. The e2e page had no iframe, which
  is why C1.18's evidence never saw it; it now adds one.
- 2026-10-01, word boundaries moved to readline's alphanumeric words
  (ADR-0013). `cursor.getEndOfWord("foo-bar baz", 0)` now returns 3
  where it returned 7, and the backward word kill and Ctrl+W, measured
  equal on 2026-09-05, now differ on `foo bar-baz` at 11: the word kill
  takes `baz`, the rubout `bar-baz`. test/reclaimedregion.test.ts pins
  the difference.

## Verification and validation

The tagged tests and the measurement records verify: built as decided. Whether the decisions
are right — whether these bindings, first-match policy and a JSON
file are what a vimmer wants — is validated only by use; the README's
planned section is the current answer, not a test.

## Residual risk

| # | Not assured |
|---|---|
| R1 | Chrome's write-rate limits (`MAX_WRITE_OPERATIONS_*`); the only refused real write the suites produce is one oversized item through the import path |
| R2 | The `auto` language under a non-English browser UI; every suite runs an English Chromium, so `auto` always resolves to English in tests |
| R3 | Concurrent edits from two devices merging through account sync |
| R4 | Test sensitivity outside the deliberate-violation checks the measurement records list: a test that cannot fail would count as evidence here without being any |
| R5 | An orphaned content script after an extension update or reload. Chrome does not inject the new script into tabs already open, so the old one keeps its listeners and runs each binding once, measured 2026-09-30: Alt+F moved one word before and after an extension reload. It is expected to keep the keymap it had, since its storage listener no longer receives changes, until the tab reloads; the harness cannot bring a reloaded unpacked extension back, so that half is unmeasured |
| R6 | The 102,400-byte total sync quota; only the 8 KB per-item limit is exercised |
| R7 | Interception of browser accelerators (Alt+F and Alt+D among the shipped chords): Chromium's source lists them outside the reserved set, but the harness cannot exercise that path (see the 2026-08-20 record), so the claim rests on real-browser use, not on a test |
| R8 | Everything A8 excludes, silently: on macOS the Alt + letter bindings never match (Cmd never matches a chord since 0.0.4); on AltGr layouts a Ctrl+Alt chord reaches the matcher with both modifiers set. No macOS runner exists in CI |
| R9 | Interception of the two reclaimed chords, and the browser-action arm that follows from it. C1.18's e2e evidence drives the MESSAGE path — the same run-operation message the command handler sends — because a reserved chord cannot be pressed under CDP (see R7 and the 2026-08-20 record). That the chord reaches the command at all, and that Chrome then closes or opens the tab, rests on the 2026-09-05 manual measurement, and the unfocused half of that measurement is itself unrecorded; test/servicecommands.test.ts covers only the worker's side, that a dispatched command with no focused field in an enabled frame calls `tabs.remove` or `tabs.create` |
| R10 | Regex patterns whose backtracking blows up through alternation rather than a nested quantifier. The guard is a shape heuristic: it reads a group holding a quantifier and repeated without an upper bound, so `(a\|aa)+` and its relatives pass it and can still take the frame away. The separator rule is syntactic too: it accepts a repeated group only when the body ends on an unquantified separator that no quantified atom in the body can match, and reads no further into what the pattern matches. A stored rule the guard would refuse, from an older version or written into storage directly, still runs and can take the frame away; the rules table flags it. The 512-character cap bounds how large such a pattern can be, not how long it runs |
| R11 | The page hook's prototype patches and `razorshell-inspect-*` events stay installed on pages the URL policy denies, so a page can detect the extension by them even where no binding will ever run. Taking the hook off those pages needs dynamic content-script registration, which is not decided |
| R12 | Edits razorshell makes through `execCommand` (kills, yanks, recasing, transposes, newlines) raise `input` but no `beforeinput`, where a native deletion raises both, measured 2026-09-30 in Chromium. A page that validates or cancels input from `beforeinput` does not see these edits. Chrome does not fire `beforeinput` for `execCommand`, and a synthetic one would be untrusted, so this stays a limit rather than a fix |
| R13 | The rich text Ctrl+W and Ctrl+T are exercised only on the test page's plain contenteditable. Editors that keep their own selection model (ProseMirror, Lexical) and re-render on `selectionchange` or `input` are not in the suite, and Ctrl+T's end-of-line probe moves the selection forward and back before it edits, so such an editor sees two selection changes it did not ask for |
