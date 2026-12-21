#!/bin/sh
# يبني برنامج ويندوز للجسر + فولدر البرنامج اللي جنبه
set -e
cd "$(dirname "$0")/.."
OUT=../bridge-build
rm -rf "$OUT"; mkdir -p "$OUT/app"
npx --yes @yao-pkg/pkg bridge/server.js --targets node22-win-x64 --output "$OUT/goldshop-bridge.exe"
cp index.html version.json sw.js gold-math.js jsqr.min.js manifest.webmanifest icon-192.png icon-512.png icon-192-maskable.png icon-512-maskable.png "$OUT/app/"
cp bridge/start-bridge.bat bridge/install-autostart.bat bridge/remove-autostart.bat "$OUT/"
echo "built: $OUT"
