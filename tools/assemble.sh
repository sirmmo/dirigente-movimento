#!/bin/sh
# Assembles a build of Dirigente Movimento into a folder (for the site, Wavedash and itch.io alike):
#   sh tools/assemble.sh <folder>
# the page, its code, the engine's modules, the game folder, the station bundles, the GTFS
# extracts, the world maps, the fonts and icons, and the achievements (their list and the
# openachievements library). The service worker is not copied: the site adds it (Pages
# workflow); the platforms do without.
set -e
cd "$(dirname "$0")/.."
out=${1:?usage: sh tools/assemble.sh <folder>}
mkdir -p "$out/vendor/opensignalbox" "$out/vendor/openachievements" "$out/data"
cp -r index.html style.css manifest.webmanifest achievements.json icons js game stations fonts "$out/"
cp -r data/gtfs data/world "$out/data/"
cp DATA.md "$out/" 2>/dev/null || true
cp -r vendor/opensignalbox/src vendor/opensignalbox/LICENSE vendor/opensignalbox/VERSION "$out/vendor/opensignalbox/"
cp vendor/openachievements/openachievements.js vendor/openachievements/openachievements.wasm vendor/openachievements/LICENSE-MIT.txt vendor/openachievements/VERSION "$out/vendor/openachievements/"
# Not needed in a browser: the station definitions for the builder, the Node loader.
rm -f "$out/stations/stations.toml"
