# User behaviour

Every action a razorshell user can take, against the states that
change its outcome, written as the user expects it. **Pinned** names
the tests that fail if the behaviour breaks, each a backticked repo
path, optionally followed by `: ` and text the file must contain. Every
row pins at least one test. A test may name the row it pins by writing
`behaviour <id>`, but this is optional. **Today** says whether the
extension does what Then says: *yes*, *no* (a defect), *undecided*
where the intended behaviour is not yet specified, or *unchecked* where
it is specified but nobody has yet looked.

`test/behaviour.test.ts` fails when the table is empty or a row is
malformed (it lacks an id like K4 or does not have exactly six cells),
when a table (a block between blank lines) lacks the exact header and
separator used below, when any later line in it does not start with
`| <id> |`,
when an id repeats, when a pin stops resolving, when a row pins no test,
when a pin names a file outside the pin roots, or when a pin's
`behaviour <id>` text names another row or a tag its file does not carry
exactly (so `behaviour K1` does not match `behaviour K11`). The pin roots
are top-level `test/*.test.ts`, `tests/**/*.spec.ts`, and top-level
`src/ui/*.stories.tsx`. A row that pins a file, with any text or none,
satisfies every tag in that file that names that row; the gate file itself is not scanned.
It also fails when a tagged file under the pin roots is not pinned by its
row, when a registered command is missing from Given, When or Then, or
when a chord in Given, When, Then or Today is not a default. Registered
commands are found by substring matching, using the default chord or,
when unassigned, the label, so `Alt+Backspace` satisfies `Alt+B` there.
The chord check extracts whole chords and tests exact membership among
defaults. It only checks chords followed by whitespace, `|`, comma,
semicolon, `)`, a sentence-ending period, or cell end, and whose key
does not start with a digit; chords written otherwise, such as in
backticks, before a colon, or `Ctrl+1`, are not checked. Tagged files
outside the pin roots are not scanned. It cannot check that a pinned or
tagged test asserts the row's Then, nor that a whole-file pin still
holds the test that mattered.

## Each command

| # | Given | When | Then | Pinned | Today |
|---|---|---|---|---|---|
| C1 | text in a field | the user presses Ctrl+A or Ctrl+E | the caret goes to the start or end of the line | `test/operation.test.ts`, `tests/e2e/extension.spec.ts: behaviour C1` (a text field in the browser) | yes |
| C2 | text in a field | the user presses Ctrl+K or Ctrl+U | the text after or before the caret is killed onto the ring | `test/killregion.test.ts`, `test/killapply.test.ts`, `tests/e2e/extension.spec.ts: behaviour C2` (a text field in the browser) | yes |
| C3 | text in a field | the user presses Alt+D or Alt+Backspace | the word after or before the caret is killed | `test/wordkill.test.ts`, `test/wordregion.test.ts`, `tests/e2e/extension.spec.ts: behaviour C3` (a text field in the browser) | yes |
| C4 | text in a field | the user presses Ctrl+D or Ctrl+H | the character after or before the caret is deleted, a whole grapheme cluster at a time | `test/wordkill.test.ts`, `test/graphemefallback.test.ts`, `tests/e2e/extension.spec.ts: behaviour C4` (a text field in the browser) | yes |
| C5 | spaces around the caret | the user presses Alt+\ | the spaces and tabs around the caret are removed | `test/horizontalspace.test.ts`, `tests/e2e/extension.spec.ts: behaviour C5` (a text field in the browser) | yes |
| C6 | a field edited since it gained focus | the user presses Alt+R | the field returns to its value at focus | `test/revertline.test.ts`, `tests/e2e/extension.spec.ts: behaviour C6` (a text field in the browser) | yes |
| C7 | a word after the caret | the user presses Alt+U, Alt+L or Alt+C | the word is upper-cased, lower-cased or capitalized | `test/caseops.test.ts`, `test/caseapply.test.ts`, `tests/e2e/extension.spec.ts: behaviour C7` (a text field in the browser) | yes |
| C8 | two words around the caret | the user presses Alt+T | the words swap | `test/caseapply.test.ts`, `tests/e2e/extension.spec.ts: behaviour C8` (a text field in the browser) | yes |
| C9 | text before the caret, the chords assigned on the shortcuts page | the user presses Ctrl+W or Ctrl+T | the word before the caret is killed, or the two characters around it swap | `test/reclaimedregion.test.ts`, `test/reclaimedflow.test.ts`, `tests/e2e/extension.spec.ts: behaviour C9` (the two commands run in a text field; the keys themselves cannot be pressed from a test) | yes |
| C10 | kill whole field, accept line or open line assigned on the options page | the user presses its chord | the field is emptied onto the ring, the form submits, or a line opens after the caret | `test/optin.test.ts`, `tests/e2e/extension.spec.ts: behaviour C10` (a text field in the browser) | yes |

## Keys in a text field

| # | Given | When | Then | Pinned | Today |
|---|---|---|---|---|---|
| K1 | a text, search, url, tel or password input, or a textarea, on an allowed page | the user presses a bound chord | the field changes as the command says and the page sees no key | `test/targets.test.ts`, `test/operation.test.ts`, `tests/e2e/extension.spec.ts` | yes |
| K2 | an email or number input, or a closed shadow root | the user presses Ctrl+A | the browser's own behaviour runs | `test/targets.test.ts`, `tests/e2e/extension.spec.ts: email input keeps native select-all`, `tests/e2e/extension.spec.ts: closed shadow root is out of reach` | yes |
| K3 | a readonly or disabled field | the user presses an editing chord | the value stays as it was | `test/killapply.test.ts`, `test/caseapply.test.ts`, `test/wordkill.test.ts`, `test/revertline.test.ts`, `tests/e2e/extension.spec.ts: behaviour K3` (Ctrl+K in a readonly text field in the browser) | yes |
| K4 | a readonly field | the user presses a motion chord (Ctrl+F, Alt+F) | the caret moves, the text stays and the page never sees the chord, as in an editable field | `test/dispatch.test.ts: behaviour K4` | yes |
| K5 | the caret before an emoji or other character outside the BMP | the user presses Ctrl+F or Ctrl+B | the caret moves over the whole character | `test/operation.test.ts: (behaviour K5)` | yes |
| K6 | text in a field | the user presses Alt+F or Alt+B | the caret lands on the word edge ADR-0013 defines | `test/endofword.test.ts`, `test/topofword.test.ts` (pure functions), `tests/e2e/extension.spec.ts: behaviour K6` (the caret in a text field) | yes |
| K7 | a non-empty selection | the user presses a motion chord | Ctrl+B and Ctrl+F collapse it to the edge they point at; Alt+B and Alt+F move from that edge | `test/operation.test.ts: behaviour K7`, `test/richword.test.ts`, `tests/e2e/extension.spec.ts: behaviour K7` | yes |
| K8 | a non-empty selection | the user presses Ctrl+Y | the yanked text replaces the selection | `test/yank.test.ts: behaviour K8` | yes |
| K9 | a kill or a case change just ran | the user presses Ctrl+Shift+_ or Ctrl+/, or the browser's own undo | the field returns to its state before it | `tests/e2e/extension.spec.ts` (Ctrl+Shift+_ and Ctrl+/ after a kill; the browser's undo after Alt+U), `tests/e2e/extension.spec.ts: behaviour K9` (the browser's undo after Alt+L, Alt+C, Alt+T), `tests/firefox/extension.spec.ts: behaviour K9` (the same in Firefox) | yes |
| K10 | IME composition in progress | the user presses a bound chord | the chord reaches the IME, the field is untouched | `test/hardening.test.ts`, `test/richtexthint.test.ts` | yes |
| K11 | IME composition in progress | the user presses Ctrl+W or Ctrl+T | the field is untouched | `test/composition.test.ts: behaviour K11` (the composition state, not the field), `tests/e2e/extension.spec.ts: behaviour K11` | yes |
| K12 | a script on the page dispatches a key event | — | razorshell does nothing | `tests/e2e/extension.spec.ts: synthetic key events are ignored` | yes |
| K13 | the page has already called preventDefault on the key | the user presses a bound chord | razorshell still runs the chord, because the user chose the chord and the page only cancelled its own default | `test/dispatch.test.ts: behaviour K13`, `tests/e2e/extension.spec.ts: behaviour K13` | yes |
| K14 | the field has a maxlength shorter than the yanked text | the user presses Ctrl+Y | the field holds at most maxlength characters | `tests/e2e/extension.spec.ts: behaviour K14` | yes |
| K15 | an open shadow root holding an input | the user presses Ctrl+K | the text after the caret is killed | `tests/e2e/extension.spec.ts: behaviour K15` | yes |
| K16 | the ring holds ten entries | the user presses Ctrl+Y then Alt+Y ten times | the field shows the newest entry again | `test/killring.test.ts` (the ring's state), `test/yank.test.ts: behaviour K16` (the field, with three and with ten entries) | yes |
| K17 | a textarea with several lines | the user runs kill whole field | the whole multi-line value goes onto the ring | `test/optin.test.ts: empties the field and puts the whole value on the ring`, `tests/e2e/extension.spec.ts: behaviour K17` (a textarea in the browser) | yes |
| K18 | a search, url or tel input in a form | the user runs accept line | the form submits when its value is valid, as Enter would | `test/optin.test.ts: behaviour K18` | yes |

## Rich text

| # | Given | When | Then | Pinned | Today |
|---|---|---|---|---|---|
| R1 | rich-text support off | the user presses a chord in a contenteditable | the page's own behaviour runs | `tests/e2e/extension.spec.ts: turning the setting off restores the native behaviour` | yes |
| R2 | rich-text support on | the user presses Ctrl+A, Ctrl+E, Ctrl+K, Ctrl+Y, Alt+\ or Alt+T | the caret or text changes as in a plain field | `tests/e2e/extension.spec.ts` | yes |
| R3 | rich-text support on | the user presses Ctrl+F, Ctrl+B, Alt+F or Alt+B | the caret moves as in a plain field | `tests/e2e/extension.spec.ts: behaviour R3` | yes |

## Pages and URL rules

| # | Given | When | Then | Pinned | Today |
|---|---|---|---|---|---|
| U1 | a rule list | the user opens a page | the first matching rule decides, or the default action | `test/urlrules.test.ts`, `src/ui/url.stories.tsx`, `tests/e2e/extension.spec.ts` | yes |
| U2 | a pattern that is malformed or backtracks catastrophically | the user saves it | the options page refuses it and says why | `test/urlrules.test.ts`, `src/ui/url.stories.tsx: CatastrophicPattern` | yes |
| U3 | a page that just became denied | the user presses Ctrl+Y | nothing from before is yanked | `test/contentpolicy.test.ts`, `tests/e2e/extension.spec.ts: behaviour U3` (a text field in the browser) | yes |

## Settings

| # | Given | When | Then | Pinned | Today |
|---|---|---|---|---|---|
| S1 | the options page | the user rebinds, unassigns or resets a command | the change is stored and every open tab follows without reload | `test/keymapmerge.test.ts`, `src/ui/keymap.stories.tsx`, `tests/e2e/extension.spec.ts` | yes |
| S2 | the browser refuses a write | the user saves any section | the section shows the refusal and shows what is really stored | `src/ui/config.stories.tsx: SaveFailure`, `src/ui/keymap.stories.tsx: SaveFailure`, `src/ui/language.stories.tsx: SaveFailure`, `src/ui/richtext.stories.tsx: SaveFailure`, `src/ui/theme.stories.tsx: SaveFailure`, `src/ui/url.stories.tsx: SaveFailure` | yes |
| S3 | a settings file that is valid, invalid, partial or over the sync quota | the user imports it | a valid file applies whole; anything else changes nothing and says why | `test/settingsio.test.ts`, `src/ui/config.stories.tsx`, `tests/e2e/extension.spec.ts` | yes |
| S4 | the user rebound a chord the tutorial teaches | the user runs the tutorial | each step names the chord the user has | `src/ui/tutorial.stories.tsx: ReboundChordTaught`, `test/tutorial.test.ts` | yes |
| S5 | the language setting | the user changes it | the tooltips follow | `test/i18n.test.ts`, `test/languages.test.ts`, `src/ui/language.stories.tsx` | yes |

## Decisions needed

Every row has a stated intended behaviour. A new row without one
needs a line in an ADR before a test can pin it.
