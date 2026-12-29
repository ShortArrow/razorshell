# Decision records

What is decided, by which criteria, and what was rejected. Each
record names the files it concerns and is rewritten in place when
its decision changes; [ADR-0000](0000-decision-records.md) sets out
how.

- [ADR-0001](0001-url-rules-first-match.md) — URL rules apply in
  order, first match wins, then a default action
- [ADR-0002](0002-glob-stays-in-segment.md) — glob wildcards stay
  inside one path segment; `**` crosses `/`
- [ADR-0003](0003-content-script-iife-build.md) — each classic-script
  entry (content script and page hook) is a separate IIFE build
- [ADR-0004](0004-keymap-override-layers.md) — keymap overrides
  are one layer over the defaults; only a GUI rebind rejects
  conflicts
- [ADR-0005](0005-contenteditable-support.md) — contenteditable
  support is opt-in and Selection-based
- [ADR-0006](0006-inspector-never-dispatches.md) — the inspector
  never dispatches key events; it reads handler code, admits what it
  cannot analyze, and confirms from real input
- [ADR-0007](0007-options-page-language-policy.md) — the options page
  localizes tooltips only; other strings are English literals
- [ADR-0008](0008-json-config-io.md) — settings import and export use
  JSON; the init.lua plan is dormant
- [ADR-0009](0009-pessimistic-storage-writes.md) — state and the view
  update only after the write succeeds; a refusal shows inline and
  the view resyncs from storage
- [ADR-0010](0010-kill-ring.md) — killed text goes on a frame-local
  ring that chains, rotates and refuses to store a password
- [ADR-0011](0011-reclaimed-reserved-chords.md) — Ctrl+W and Ctrl+T
  ship unassigned as commands the user opts into, and reproduce the
  browser action they displace outside a text field
- [ADR-0012](0012-unassigned-keymap-entries.md) — bindings whose
  readline chord is an everyday browser key ship unassigned in the
  keymap itself, and bind through the row's own capture
- [ADR-0013](0013-readline-word-boundaries.md) — word motions, kills
  and case operations follow readline's alphanumeric words; Ctrl+W
  keeps its whitespace boundary
- [ADR-0014](0014-rich-text-hint.md) — with rich text support off,
  the first chord pressed in a rich editor shows a one-time hint naming
  the setting, and never takes the key
- [ADR-0015](0015-anonymous-uninstall-survey.md) — after an uninstall,
  Chrome opens an anonymous form asking why, with the version prefilled
- [ADR-0016](0016-revert-line.md) — revert-line restores the whole
  value a field held when it gained focus, and keeps none from a
  password field
- [ADR-0017](0017-reclaimed-chords-in-rich-text.md) — the reclaimed
  chords act in rich text editors, and Ctrl+T refuses to cross a
  formatting boundary
- [ADR-0018](0018-tutorial.md) — a tutorial opens from the toolbar
  icon's menu and advances on the field state each chord produces
- [ADR-0019](0019-release-approval.md) — a release tag is checked and
  tested, and the release is published only once its owner approves
- [ADR-0020](0020-firefox-support.md) — what a Firefox build of
  razorshell supports, and how it is built, tested and shipped
  (Draft)
- [ADR-0021](0021-motion-from-a-selection.md) — a motion from a
  selection leaves it in the direction of travel (Proposed)
