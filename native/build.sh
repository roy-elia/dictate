#!/bin/sh
# Builds the native dictation/paste helper into native/build/DictateHelper (arm64, ad-hoc signed by the linker).
set -e
cd "$(dirname "$0")"
mkdir -p build
swiftc -O -target arm64-apple-macos13 \
  -o build/DictateHelper DictateHelper.swift \
  -framework Speech -framework AVFoundation -framework ApplicationServices -framework CoreAudio -framework AppKit -framework EventKit \
  -Xlinker -sectcreate -Xlinker __TEXT -Xlinker __info_plist -Xlinker Info.plist
codesign --force --sign - --identifier com.royelia.dictate.helper -r='designated => identifier "com.royelia.dictate.helper"' build/DictateHelper
echo "built native/build/DictateHelper"
# Parakeet speech engine (SwiftPM, depends on FluidAudio); the first build takes several minutes
(cd parakeet && swift build -c release --product DictateParakeet 2>&1 | tail -1)
cp parakeet/.build/release/DictateParakeet build/DictateParakeet
codesign --force --sign - --identifier com.royelia.dictate.parakeet -r='designated => identifier "com.royelia.dictate.parakeet"' build/DictateParakeet
echo "built native/build/DictateParakeet"
