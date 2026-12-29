#!/bin/bash
# Usage (Git Bash): .claude/skills/scout-test-level/run.sh <level number> <probe.js> <output folder> [budget ms]
# Plays the level headless and prints what the probe logged; pictures go to the output folder.
set -e
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/../../.." && pwd)"
LEVEL="$1"; PROBE="$2"; OUT="$3"; BUDGET="${4:-15000}"
[ -n "$OUT" ] || { echo "usage: run.sh <level> <probe.js> <output folder> [budget ms]"; exit 1; }
mkdir -p "$OUT"
TAG="__test$$"   # (a name of its own, so several can run at once)
cp "$HERE/harness.js" "$ROOT/$TAG-harness.js"
cp "$PROBE" "$ROOT/$TAG-probe.js"
trap 'rm -f "$ROOT/$TAG-harness.js" "$ROOT/$TAG-probe.js" "$ROOT/$TAG.html"' EXIT
sed "s#<script src=\"src/game/main.js\"></script>#<script src=\"$TAG-harness.js\"></script><script src=\"$TAG-probe.js\"></script>&#" "$ROOT/index.html" > "$ROOT/$TAG.html"
grep -q $TAG-harness.js "$ROOT/$TAG.html" || { echo "main.js script tag not found in index.html"; exit 1; }
PROFILE="$(mktemp -d)"
timeout 540 "/c/Program Files/Google/Chrome/Application/chrome.exe" --headless=new --use-angle=swiftshader \
  --enable-unsafe-swiftshader --allow-file-access-from-files --window-size=800,450 \
  --user-data-dir="$(cygpath -m "$PROFILE")" --virtual-time-budget="$BUDGET" --dump-dom \
  "file:///$(cygpath -m "$ROOT")/$TAG.html?campaignTest=$LEVEL" 2>/dev/null > "$OUT/dom.html" || echo "Chrome exit $?"
awk '/<pre id="res"/{on=1; sub(/.*<pre id="res"[^>]*>/, "")} on{if (sub(/<\/pre>.*/, "")) {print; exit} print}' "$OUT/dom.html" > "$OUT/result.txt"
[ -s "$OUT/result.txt" ] || { echo "no result (the level never started?)"; exit 1; }
grep -v '^SHOT ' "$OUT/result.txt"
grep '^SHOT ' "$OUT/result.txt" | while read -r _ name data; do
  echo "${data#*,}" | base64 -d > "$OUT/shot_$name.png"; echo "saved $OUT/shot_$name.png"
done
