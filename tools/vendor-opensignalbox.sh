#!/bin/sh
# Copies the OpenSignalbox engine (https://github.com/sirmmo/opensignalbox) into
# vendor/opensignalbox/: its modules (src/), the simulator, the checker and the importer (tools/),
# its licence; and notes the version and commit in vendor/opensignalbox/VERSION.
#   sh tools/vendor-opensignalbox.sh [path to an opensignalbox checkout]   (default: ../opensignalbox, or $OPENSIGNALBOX)
# Dirigente Movimento changes nothing in vendor/: change the engine there, and copy it again.
set -e
cd "$(dirname "$0")/.."
src=${1:-${OPENSIGNALBOX:-../opensignalbox}}
[ -f "$src/src/sim.js" ] || { echo "no OpenSignalbox checkout at $src" >&2; exit 1; }
dst=vendor/opensignalbox
rm -rf "$dst"
mkdir -p "$dst/tools"
cp -r "$src/src" "$dst/"
cp "$src/LICENSE" "$src/package.json" "$dst/"
for f in simulate.mjs check.mjs import.mjs; do [ -f "$src/tools/$f" ] && cp "$src/tools/$f" "$dst/tools/"; done
version=$(sed -n 's/^ *"version": *"\([^"]*\)".*/\1/p' "$src/package.json")
commit=$(git -C "$src" rev-parse --short=12 HEAD 2>/dev/null || echo unknown)
dirty=$(git -C "$src" status --porcelain --untracked-files=no 2>/dev/null | grep -q . && echo " (with uncommitted changes)" || true)
printf 'opensignalbox %s\ncommit %s%s\ncopied %s by tools/vendor-opensignalbox.sh\n' "$version" "$commit" "$dirty" "$(date -u +%Y-%m-%d)" > "$dst/VERSION"
cat "$dst/VERSION"
