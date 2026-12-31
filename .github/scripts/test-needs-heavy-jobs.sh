#!/usr/bin/env bash
# Behaviour examples for needs-heavy-jobs.sh: each gives the paths a change
# touches and the answer expected.
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
failures=0

expect() {
  local name="$1" want="$2" paths="$3" got
  got="$(printf '%s' "$paths" | bash "$here/needs-heavy-jobs.sh")"
  if [ "$got" != "$want" ]; then
    echo "FAIL: $name (answered $got, expected $want)"
    failures=$((failures + 1))
  else
    echo "ok: $name"
  fi
}

document() {
  expect "$1 alone skips the heavy jobs" false "$1
"
}

not_a_document() {
  expect "$1 needs the heavy jobs: $2" true "$1
"
}

document README.md
document CLAUDE.md
document docs/CHANGELOG.md
document docs/behaviour.md
document docs/assurance.md
document docs/decisions/0021-motion-from-a-selection.md

expect "documents together skip the heavy jobs" false 'README.md
docs/behaviour.md
docs/decisions/README.md
'
expect "one source file among documents needs the heavy jobs" true 'README.md
src/content.ts
'
expect "a change that names no path needs the heavy jobs" true ''
expect "a last path without its line end is still read" true 'README.md
src/content.ts'

not_a_document src/content.ts "a source file"
not_a_document src/_locales/en/messages.json "a string the extension ships"
not_a_document public/manifest.json "a file the extension ships"
not_a_document .github/workflows/ci.yml "the workflow itself"
not_a_document .github/scripts/needs-heavy-jobs.sh "the answer itself"
not_a_document tests/e2e/extension.spec.ts "a test of the heavy jobs"
not_a_document tests/storybook/notes.md "Markdown beside a heavy suite"
not_a_document src/ui/help.md "Markdown the build could import"
not_a_document docs/decisions/sub/x.md "a directory of the decisions nothing vouches for"
not_a_document docs/guide/intro.md "a directory of docs/ nothing vouches for"
not_a_document docs/diagram.svg "a non-Markdown file in docs/"
not_a_document sub/README.md "a README that is not the root one"
not_a_document docs.md "a file only named like the docs directory"
not_a_document package.json "the dependencies"
not_a_document pnpm-lock.yaml "the lockfile"

# A file moved from the source into docs/: two trees, no commit.
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
git -C "$work" init -q
mkdir "$work/src" "$work/docs"
printf 'export {};\n' >"$work/src/content.ts"
git -C "$work" add -A
before="$(git -C "$work" write-tree)"
git -C "$work" mv src/content.ts docs/content.md
after="$(git -C "$work" write-tree)"
expect "a source file moved among the documents needs the heavy jobs" true \
  "$(git -C "$work" diff --no-renames --name-only "$before" "$after")
"

# The workflow must list paths the same way, or the example above pins
# only this file.
if grep -q -- 'git diff --no-renames --name-only "$BASE" "$GITHUB_SHA"' \
  "$here/../workflows/ci.yml"; then
  echo "ok: the workflow lists both paths of a moved file"
else
  echo "FAIL: the workflow does not list paths with --no-renames"
  failures=$((failures + 1))
fi

# An empty answer (the script failed inside the echo) must run the jobs,
# so each job skips only on an explicit `false`.
gated="$(grep -c -- "if: needs.scope.outputs.heavy != 'false'" "$here/../workflows/ci.yml" || true)"
if [ "$gated" -eq 3 ]; then
  echo "ok: the three jobs skip only on an explicit false"
else
  echo "FAIL: $gated of the three jobs skip only on an explicit false"
  failures=$((failures + 1))
fi

if [ "$failures" -ne 0 ]; then
  echo "$failures example(s) failed"
  exit 1
fi
