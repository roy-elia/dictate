![CI](https://github.com/roy-elia/dictate/actions/workflows/ci.yml/badge.svg)

# Dictate

Voice dictation and meeting notes for macOS, with local speech recognition: hold a key, speak, and the text is pasted into the app you are using.

**[Try the demo](https://roy-elia.github.io/?demo=roy-flow)** · Simulated, runs in the browser; the app itself needs macOS. More projects: [roy-elia.github.io](https://roy-elia.github.io)

## Screenshots

Rendered from the app's own UI with its built-in sample data.

![Home: dictation history and stats](docs/screenshots/home.png)

![A Notetaker meeting note with its summary](docs/screenshots/meeting-note.png)

![The Dictate pill: ready, listening hands-free, and working](docs/screenshots/pill.png)

## Features

- **Dictation in any app.** Hold Fn to talk and release to paste, or use hands-free mode: press once to start and again to paste. Esc cancels. Shortcuts can be changed in Settings.
- **Speech to text.** NVIDIA Parakeet on the Neural Engine is the default engine. Whisper (whisper.cpp) takes over for languages Parakeet does not cover, or until the Parakeet model is downloaded. Apple Speech can also be chosen, and fills in while another engine is not ready (see [Privacy](#privacy)).
- **Text clean-up without a model.** Removes fillers and stutters, applies your dictionary and snippets, and keeps text literal in code editors and terminals. Saying "press enter" at the end presses Return after pasting.
- **Learns from your edits.** When you correct a name right after dictating it, the corrected spelling is added to your dictionary.
- **Notetaker.** Records a meeting from your microphone and your Mac's sound output (Core Audio process tap), shows live words in a side panel, and saves a note with the transcript. Transcripts from other notetakers can be imported (WebVTT, SubRip, Otter text).
- **Optional Claude features** with your own Anthropic API key: dictation polish, rewrite styles (rewrite the selected text with a shortcut), voice draft and voice edit (speak an instruction about the text on screen or the selected text), meeting summaries, questions about a meeting with ready-made templates, translation, and a monthly spending limit.
- **Local MCP server.** Gives Claude Desktop or another MCP client read-only access to Notetaker notes (`list_meetings`, `get_meeting`, `search_meetings`), over stdio or HTTP on 127.0.0.1. Dictation history is not exposed.
- **Dictate pill.** A small pill at the edge of the screen shows the recording state and holds shortcuts to Notetaker, Quick notes and rewrite styles. Closing the window keeps the pill and shortcuts running; the app quits from its menu-bar icon.
- **Quick notes.** A small always-on-top notes window you can type or dictate into.
- **Data on your Mac.** History, notes, dictionary and settings are kept in one JSON file, with retention settings and a JSON export.

## Architecture

```mermaid
flowchart LR
  R["Renderer (React)<br/>Dictate window, pill, Quick notes"] <-->|"IPC (preload bridge)"| M["Electron main process<br/>state, text pipeline, Claude calls"]
  M <-->|"JSON lines"| H["DictateHelper (Swift)<br/>event tap, mic, paste,<br/>system audio, calendar, Apple Speech"]
  M <-->|"JSON lines"| P["DictateParakeet (Swift)<br/>Parakeet via FluidAudio"]
  M <-->|"HTTP on 127.0.0.1"| W["whisper-server<br/>(whisper.cpp, Metal / Core ML)"]
  M --> S["MCP server<br/>stdio and local HTTP"]
  M -.->|"optional, your key"| A["Anthropic API"]
```

- `electron/`: main process. Windows, IPC, the data store (`data.ts`), speech engines (`parakeet.ts`, `whisper.ts`), Claude calls (`ai.ts`), the MCP server (`mcpServer.ts`, `mcpTools.ts`, `mcp-stdio.ts`) and menus.
- `src/`: React renderer (pages, settings, the pill in `src/flowbar/`). `src/shared/` holds the logic both sides use, covered by the unit tests: text pipeline, hotkeys, state, auto-learn, transcript import, AI usage.
- `native/DictateHelper.swift`: one Swift helper process for global shortcuts (CGEventTap), microphone capture, pasting, the system-audio tap, Accessibility checks, calendar access and Apple Speech.
- `native/parakeet/`: a Swift package that runs Parakeet through [FluidAudio](https://github.com/FluidInference/FluidAudio).
- `scripts/`: builds whisper.cpp, bundles the main process with esbuild, signs and installs the app, and generates the UI sounds.

## Tech stack

Electron 45, React 19, TypeScript, Vite, Vitest, esbuild and electron-builder. Swift 6 with AVFoundation, Core Audio, EventKit and the Speech framework. whisper.cpp and FluidAudio (Core ML) for speech recognition. The Anthropic TypeScript SDK for the optional Claude features.

## Privacy

- Parakeet and Whisper transcribe on the Mac. Apple Speech, which can be chosen and is also the fallback while another engine is not ready, is told to stay on the device only where macOS supports that for the language. Otherwise Apple may process the audio on its servers.
- Dictate itself does not upload recordings. Transcript text leaves the Mac through the Claude features below, and through any MCP client you connect, which may send the notes it reads to its own service.
- Claude features are off until you add your own Anthropic API key. When you use one, the text it needs (the dictation, the selected or on-screen text, or the meeting transcript) is sent to Anthropic's API with that key. The key is stored encrypted with Electron's `safeStorage`.
- The speech models are downloaded once from Hugging Face. The app has no account, analytics or server of its own.
- The MCP server listens on 127.0.0.1 only, uses a per-install secret path, and is read-only.

## Requirements

- A Mac with Apple silicon, macOS 14 Sonoma or later (Notetaker's system-audio capture needs macOS 14.2)
- Xcode Command Line Tools with Swift 6 (`xcode-select --install`)
- CMake and Git, to build whisper.cpp (`brew install cmake`)
- Node.js 20.19 or later, or 22.12 or later
- Disk space for the models: Parakeet 632 MB; the Whisper model is downloaded on first use

## Build and run

```bash
git clone https://github.com/roy-elia/dictate.git
cd dictate
npm ci
npm run app:build     # web build, main process, Swift helpers, whisper-server, app bundle, ad-hoc signing
npm run app:install   # copies the app to ~/Applications/Dictate.app and opens it
```

`npm run app:build` builds `vendor/whisper/whisper-server` from whisper.cpp source (`scripts/build-whisper.sh`) when it is missing; the binary is not committed. Run `npm run whisper` to rebuild it. The first build takes several minutes while Swift fetches and compiles FluidAudio.

The app is signed ad hoc and not notarised. On first launch, allow Microphone, Accessibility and Input Monitoring when macOS asks, then download the Parakeet model in Settings.

## Development

```bash
npm run app:dev       # Vite with live reload plus Electron
npm test              # unit tests (Vitest)
npm run typecheck     # renderer and main process
npm run test:native   # builds the Swift helper and runs its self-test (needs Swift)
```

## Upgrading from the previous app name

On first launch, Dictate moves the data folder of the app's previous name in `~/Library/Application Support` to `~/Library/Application Support/Dictate`, if the new folder does not exist yet. Quit the old app first. The bundle identifier changed, so macOS treats Dictate as a new app: grant Microphone, Accessibility, Input Monitoring and the other permissions again, and remove the old entries from System Settings. If Claude features stop working, paste your API key again in Settings.

## Uninstall

Quit Dictate from its menu-bar icon, move `~/Applications/Dictate.app` to the Trash, and delete `~/Library/Application Support/Dictate` to remove your notes, settings and models.

## Licence

MIT, see [LICENSE](LICENSE). Third-party components and models are listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
