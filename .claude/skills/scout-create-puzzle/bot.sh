#!/bin/bash
# Usage (Git Bash): .claude/skills/scout-create-puzzle/bot.sh <output folder> <level numbers...>
# The puzzle bot (bot.js) plays each level's puzzles headless, using the positions in bot-plans.json.
# Prints each level's failures; the full log is <output folder>/out_N.txt. Run 4-6 levels at a time.
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/../../.." && pwd)"
OUT="$1"; shift
[ -n "$OUT" ] && [ $# -gt 0 ] || { echo "usage: bot.sh <output folder> <level numbers...>"; exit 1; }
mkdir -p "$OUT"
trap 'rm -f "$ROOT/__bot.js" "$ROOT/__bot.html"' EXIT
{
  # A fake clock, and handles on the game's parts
  cat <<'JS'
(function(F){
  let now=0; const cbs=[];
  performance.now=()=>now; window.requestAnimationFrame=cb=>{cbs.push(cb);return cbs.length;}; window.cancelAnimationFrame=()=>{};
  setInterval(()=>{ now+=33; cbs.splice(0).forEach(cb=>{try{cb(now)}catch(e){console.error(e)}}); },20);
  [['Impediments','__imp'],['Player','__p']].forEach(([name,key])=>{const C=F[name]; F[name]=class extends C{constructor(...a){super(...a);window[key]=this;}};});
})(window.Forest);
JS
  printf 'window.__plans='; cat "$HERE/bot-plans.json"; echo ';'
  cat "$HERE/bot.js"
} > "$ROOT/__bot.js"
sed 's#<script src="src/game/main.js"></script>#<script src="__bot.js"></script>&#' "$ROOT/index.html" > "$ROOT/__bot.html"
grep -q __bot.js "$ROOT/__bot.html" || { echo "main.js script tag not found in index.html"; exit 1; }
for n in "$@"; do
  b=160000; case $n in 7|10|14|20) b=240000;; esac
  ( profile="$(mktemp -d)"
    timeout 500 "/c/Program Files/Google/Chrome/Application/chrome.exe" --headless=new --use-angle=swiftshader \
      --enable-unsafe-swiftshader --allow-file-access-from-files --window-size=800,450 \
      --user-data-dir="$(cygpath -m "$profile")" --virtual-time-budget=$b --dump-dom \
      "file:///$(cygpath -m "$ROOT")/__bot.html?campaignTest=$n" 2>/dev/null | sed -n '/RESULT/,/^END/p' > "$OUT/out_$n.txt" ) &
done
wait
for n in "$@"; do
  echo "== level $n"
  if grep -q '^FAILS' "$OUT/out_$n.txt"; then grep -v '^    ok\|^<pre\|^END' "$OUT/out_$n.txt"; else echo "NO RESULT (timed out or never started)"; fi
done
