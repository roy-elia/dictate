---
owner: roy-elia
status: active
last_updated: 2026-11-30
source_of_truth: local
tags: [architecture]
---
# Dictate architecture

How the code fits together, written from a static reading of `main` on 2026-11-30. Nothing was built or run. Update this file in place when a component, data flow or invariant changes.

## Processes
| Process | Code | Role |
|---|---|---|
| Electron main | `electron/main.ts` | Windows, hotkeys, dictation and meeting flow, IPC, storage |
| Renderers | `src/` | Sandboxed, context-isolated pages served over `app://` |
| Native helper | `native/DictateHelper.swift` | Hotkey event tap, audio, Apple Speech, paste, calendar. JSON lines; spawned on demand and revived (`electron/helper.ts`) |
| Parakeet | `native/parakeet/` | Speech-to-text child process (`electron/parakeet.ts`) |
| Whisper server | `electron/whisper.ts` | Speech-to-text over loopback HTTP |
| MCP server | `electron/mcpServer.ts` | HTTP inside the main process, plus a stdio entry run as a separate Node process |

## Dictation flow
1. The helper's event tap matches a shortcut (Fn to hold by default, `src/shared/hotkeys.ts`). A double tap starts hands-free mode.
2. The main process picks an engine: Parakeet or Whisper, with Apple Speech as the fallback while a model is missing, loading or failed.
3. On stop, the audio is transcribed.
4. Text passes through rules, optional Claude clean-up with a short time limit, dictionary, snippets and optional rewrite.
5. The text is put on the clipboard, the helper presses Command-V, and the earlier clipboard is restored.
6. Auto-learn and history run afterwards.

Meetings (notetaker) transcribe audio chunks in order, save on stop, then summarise. Dictation is blocked while a meeting records, and one dictation is capped at 20 minutes.

## IPC
`electron/preload.ts` allows only the channels listed in `src/shared/ipc.ts`; handlers are in `electron/main.ts`. History changes are owned by the main process (see `AGENTS.md`).

## State (Electron user data folder)
- `data.json`: written atomically with owner-only permissions (`electron/data.ts`).
- Kept audio under a size and file-count cap.
- The Anthropic key, encrypted with Electron safe storage (`electron/ai.ts`).
- `meetings-mcp.json`: a plaintext, owner-only copy of all meetings, transcripts and notes included. The MCP server reads this file.
- MCP settings, speech models, window state, AI usage and logs.

## Network and permissions
- Speech model downloads (Whisper and Core ML from Hugging Face; Parakeet through FluidAudio).
- Anthropic requests when AI features are on, including a connection prewarm. Anthropic receives the dictated text (clean-up and rewrite), the front window's readable text (Instruct), the selected text (Commands), meeting transcripts (summary, catch-up and Ask) and dictation samples (voice profile).
- Apple Speech runs on the device only where the locale supports it. Otherwise the audio goes to Apple's servers.
- macOS permissions: microphone, speech recognition, Accessibility, Input Monitoring, system audio and calendar.
- The MCP server starts on every launch. It accepts loopback hosts and origins only, on a secret path.
- Any connected MCP client can read full meeting transcripts and notes. What that client sends to its own service is outside Dictate's control.

## Invariants
- Single instance; Quit closes windows and the app keeps running.
- The helper never reads secure text fields (auto-learn read-back and Instruct's window text). Pasting into them is not blocked.

## Build and test
Vitest tests in `tests/`, a Swift self-test in the helper, `native/build.sh`, `scripts/build-whisper.sh`, `scripts/sign.sh` (ad-hoc, arm64). CI (`.github/workflows/ci.yml`) runs type checks, tests and the web build on Linux; it does not build the Swift code or package the app.
