#!/usr/bin/env bash
# Answer whether a change needs the jobs that build and drive the extension
# in a browser: e2e-windows, firefox and snapshots.
#
# Usage: git diff --no-renames --name-only BASE HEAD | needs-heavy-jobs.sh
#
# Without --no-renames a file moved out of the source into docs/ is listed
# under its new path alone and would pass for a document.
#
# Reads the paths a change touches, one a line, and prints `false` when
# every one is a document:
#   README.md and CLAUDE.md at the root;
#   a Markdown file directly in docs/ or docs/decisions/.
# No test of the three jobs reads those, and no class name in them is used
# by the extension: Tailwind scans them during the build and adds only rules
# that match no element. The check job still runs on every
# change: its unit tests read README.md, docs/behaviour.md and
# docs/assurance.md. Prints `true` otherwise, and for a change that names
# no path, so that an answer that cannot be worked out runs the jobs.
set -euo pipefail
export LC_ALL=C

is_document() {
  local path="$1" name
  case "$path" in
    README.md | CLAUDE.md) return 0 ;;
    docs/decisions/*) name="${path#docs/decisions/}" ;;
    docs/*) name="${path#docs/}" ;;
    *) return 1 ;;
  esac
  case "$name" in
    */*) return 1 ;;
    *.md) return 0 ;;
  esac
  return 1
}

seen=0
while IFS= read -r path || [ -n "$path" ]; do
  [ -n "$path" ] || continue
  seen=1
  if ! is_document "$path"; then
    echo true
    exit 0
  fi
done

if [ "$seen" -eq 1 ]; then
  echo false
else
  echo true
fi
