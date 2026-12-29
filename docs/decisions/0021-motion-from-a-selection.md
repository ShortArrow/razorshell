# ADR-0021: A motion from a selection leaves it in the direction of travel

Status: Proposed

## Context

A text field can hold a selection when a motion chord arrives, from a
double click, a drag or Shift with the arrows. Every motion used to
measure from `selectionEnd`. A forward motion then left the selection
as expected, but Ctrl+B and Alt+B started from the far end and landed
inside the text that had been selected: with "bar" selected in
"foo bar baz", Ctrl+B put the caret between "b" and "a".

readline has no selection to compare with. The browser's own arrow
keys collapse a selection to the edge they point at: Left to the
start, Right to the end.

## Decision

- A backward motion (Ctrl+B, Alt+B) measures from `selectionStart`.
- A forward motion (Ctrl+F, Alt+F) measures from `selectionEnd`.
- Ctrl+A and Ctrl+E keep measuring from `selectionStart` and
  `selectionEnd` as before, which already follows this rule.
- A backward motion from a selection that starts at 0 collapses the
  selection to 0.

## Consequences

The caret never stops inside the text that was selected, and a motion
goes the way the matching arrow key would. With a collapsed caret
nothing changes, because both ends are the same position.
