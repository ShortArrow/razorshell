# User behaviour

Every action a razorshell user can take, against the states that
change its outcome, written as the user expects it. **Pinned** names
the test that fails if the behaviour breaks; *none* marks a cell still
to pin. **Today** says whether the extension does what Then says:
*yes*, *no* (a defect), *undecided* where the intended behaviour is
not yet specified, or *unchecked* where it is specified but nobody has
yet looked.

## Keys in a text field

| # | Given | When | Then | Pinned | Today |
|---|---|---|---|---|---|
| K1 | a text, search, url, tel or password input, or a textarea, on an allowed page | the user presses a bound chord | the field changes as the command says and the page sees no key | targets.test, operation.test, e2e | yes |
| K2 | an email or number input, or a closed shadow root | the user presses Ctrl+A | the browser's own behaviour runs | targets.test; e2e for email and closed shadow root | yes |
| K3 | a readonly or disabled field | the user presses an editing chord | the value stays as it was | killapply, caseapply, wordkill, revertline | yes |
| K4 | a readonly field | the user presses a motion chord (Ctrl+F, Alt+F) | the caret moves or the key reaches the page | none | undecided |
| K5 | the caret before an emoji or other character outside the BMP | the user presses Ctrl+F or Ctrl+B | the caret moves over the whole character | none | **no**: it moves one UTF-16 code unit and lands inside the character (`operation.ts` moveToNextChar / moveToPreviousChar) |
| K6 | text in a field | the user presses Alt+F or Alt+B | the caret lands on the word edge ADR-0013 defines | endofword, topofword (pure functions only) | yes |
| K7 | a non-empty selection | the user presses a motion chord | the selection collapses to the stated edge | none | undecided |
| K8 | a non-empty selection | the user presses Ctrl+Y | the yanked text replaces the selection | none (e2e only for collapsed caret) | unchecked |
| K9 | a kill or a case change just ran | the user presses Ctrl+_, Ctrl+/ or Ctrl+Z | the field returns to its state before it | e2e: Ctrl+_ and Ctrl+/ after a kill, Ctrl+Z after Alt+U | yes for those; Alt+L, Alt+C, Alt+T unpinned |
| K10 | IME composition in progress | the user presses a bound chord | the chord reaches the IME, the field is untouched | hardening, richtexthint | yes |
| K11 | IME composition in progress | the user presses Ctrl+W or Ctrl+T (reclaimed) | the field is untouched | none | undecided: the browser-command path does not check composition |
| K12 | a script on the page dispatches a key event | — | razorshell does nothing | e2e only | yes |
| K13 | the page has already called preventDefault on the key | the user presses a bound chord | — | none | undecided: no ADR says |
| K14 | the field has a maxlength shorter than the yanked text | the user presses Ctrl+Y | the field holds at most maxlength characters | none | unchecked |
| K15 | an open shadow root holding an input | the user presses Ctrl+K | the text after the caret is killed | e2e for rubout only | unchecked |
| K16 | the ring holds ten entries | the user presses Ctrl+Y then Alt+Y eleven times | the field cycles back to the first entry | killring (state only) | yes |
| K17 | a textarea with several lines | the user runs kill whole field | the whole multi-line value goes onto the ring | unit and e2e on an input only | unchecked |
| K18 | a search, url or tel input in a form | the user runs accept line | the form submits | none (text only) | unchecked |

## Rich text

| # | Given | When | Then | Pinned | Today |
|---|---|---|---|---|---|
| R1 | rich-text support off | the user presses a chord in a contenteditable | the page's own behaviour runs | hardening | yes |
| R2 | rich-text support on | the user presses Ctrl+A, E, F, B, K, U or Alt+F, B | the caret or text changes as in a plain field | e2e for Ctrl+A, Ctrl+E, kill, yank, rubout, Alt+\\, transpose; Ctrl+F, Ctrl+B, Alt+F, Alt+B none | yes for the pinned ones |

## Pages and URL rules

| # | Given | When | Then | Pinned | Today |
|---|---|---|---|---|---|
| U1 | a rule list | the user opens a page | the first matching rule decides, or the default action | urlrules, url.stories, e2e | yes |
| U2 | a pattern that is malformed or backtracks catastrophically | the user saves it | the options page refuses it and says why | urlrules, url.stories | yes |
| U3 | a page that just became denied | the user presses Ctrl+Y | nothing from before is yanked | contentpolicy | yes |

## Settings

| # | Given | When | Then | Pinned | Today |
|---|---|---|---|---|---|
| S1 | the options page | the user rebinds, unassigns or resets a command | the change is stored and every open tab follows without reload | keymapmerge, keymap.stories, e2e | yes |
| S2 | the browser refuses a write | the user saves any section | the section shows the refusal and shows what is really stored | SaveFailure stories | yes |
| S3 | a settings file that is valid, invalid, partial or over the sync quota | the user imports it | a valid file applies whole; anything else changes nothing and says why | settingsio, config.stories, e2e | yes |
| S4 | the user rebound a chord the tutorial teaches | the user runs the tutorial | each step names the chord the user has | none for a rebound chord; tutorial.test pins unassigned steps | unchecked |
| S5 | the language setting | the user changes it | the tooltips and tutorial follow | i18n, languages, language.stories | yes |

## Defects found

- K5: Ctrl+F and Ctrl+B move by UTF-16 code unit, so over an emoji the
  caret lands between its two halves and the next typed character
  breaks it.

## Decisions needed

K4, K7, K11 and K13 have no stated intended behaviour. Each needs a
line in an ADR before a test can pin it.
