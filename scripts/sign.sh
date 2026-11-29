#!/bin/sh
# Ad-hoc signs the packaged app (identity "-", no notarisation): helper and whisper-server first, then the bundle.
# Ad-hoc signatures normally pin macOS privacy grants (Accessibility, Input Monitoring, Microphone) to the exact
# build (designated requirement = cdhash), so every rebuild lost them. An explicit designated requirement on the
# bundle identifier keeps the grants across rebuilds.
set -e
cd "$(dirname "$0")/.."
APP="release/mac-arm64/Dictate.app"
[ -d "$APP" ] || { echo "missing $APP (run electron-builder first)"; exit 1; }
codesign --force --sign - --identifier com.royelia.dictate.helper \
  -r='designated => identifier "com.royelia.dictate.helper"' "$APP/Contents/Resources/DictateHelper"
# nested Mach-O executables must be signed before the bundle that contains them
WHISPER="$APP/Contents/Resources/whisper/whisper-server"
[ -f "$WHISPER" ] || { echo "missing $WHISPER"; exit 1; }
codesign --force --sign - --identifier com.royelia.dictate.whisper \
  -r='designated => identifier "com.royelia.dictate.whisper"' "$WHISPER"
PARAKEET="$APP/Contents/Resources/DictateParakeet"
[ -f "$PARAKEET" ] || { echo "missing $PARAKEET"; exit 1; }
codesign --force --sign - --identifier com.royelia.dictate.parakeet \
  -r='designated => identifier "com.royelia.dictate.parakeet"' "$PARAKEET"
codesign --force --deep --sign - "$APP"
# re-sign the outer bundle only (not --deep, nested frameworks keep their own identifiers)
codesign --force --sign - --identifier com.royelia.dictate -r='designated => identifier "com.royelia.dictate"' "$APP"
codesign --verify --deep --strict "$APP" && echo "signed (ad-hoc, stable requirement): $APP"
