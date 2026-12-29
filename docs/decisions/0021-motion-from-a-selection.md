# ADR-0021: A motion from a selection starts at the edge it points at

Status: Proposed

## Context

A text field can hold a selection when a motion chord arrives, from a
double click, a drag or Shift with the arrows. Every motion in a text
field used to measure from `selectionEnd`: with "bar" selected in
"foo bar baz", Ctrl+B put the caret between "b" and "a", inside the
text that had been selected, and Ctrl+F stepped one past its end.

In a rich-text editor the same chords run `Selection.modify`, which
already collapses a selection to the edge the motion points at, as
the browser's Left and Right arrows do in both kinds of field. A
person cannot be expected to know which kind of field they are in, so
the two must agree. readline has no selection to compare with.

## Decision

- Ctrl+B with a selection collapses it to its start, and Ctrl+F to its
  end, without stepping further.
- Alt+B moves to the word boundary reached from the selection's start,
  and Alt+F to the one reached from its end.
- Ctrl+A and Ctrl+E keep measuring from the start and the end.
- A text field and a rich-text editor follow the same rule.

## Consequences

With "bar" selected in "foo bar baz", Ctrl+B ends at 4, Ctrl+F at 7,
Alt+B at 0 and Alt+F at 11, in either kind of field. With a collapsed
caret nothing changes.
