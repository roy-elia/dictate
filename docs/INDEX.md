---
owner: roy-elia
status: active
last_updated: 2026-11-30
source_of_truth: local
tags: [index]
---
# docs index

Purpose: shared, durable context for dictate. Read this before placing or finding a file.

`docs/screenshots/` holds the README screenshots. The long-form documents sit at the repository root.

| File | Summary (one line) | Read when | Owner |
|---|---|---|---|
| `README.md` | What Dictate is, install, first launch, update, uninstall, dev commands (root, outside `docs/`) | Building or running the app | roy-elia |
| `THIRD_PARTY_NOTICES.md` | Licences of bundled fonts, libraries and models (root, outside `docs/`) | Adding or changing fonts or dependencies | roy-elia |
| `docs/screenshots/` | README screenshots rendered from the app's UI with sample data | Updating the README images | roy-elia |
| `docs/architecture.md` | Components, data flow, state and invariants | Changing structure or tracing how parts connect | roy-elia |

## Where does X go
| I am producing | Put it in | Owning skill | Tracked |
|---|---|---|---|
| Renderer UI (pages, components, flowbar, settings) | `src/pages`, `src/components`, `src/flowbar`, `src/settings` | manual | Yes |
| Logic shared by renderer and main | `src/shared` | manual | Yes |
| Main-process code (Electron) | `electron` | manual | Yes |
| Unit test | `tests/<module>.test.ts` | manual | Yes |
| Swift helper or Parakeet engine | `native` | manual | Yes |
| Build, sign, install or asset-generation script | `scripts` | manual | Yes |
| App icon or tray asset | `build` | manual | Yes |
| Bundled sound or tray image | `resources` | manual | Yes |
| A decision and its reasoning | `docs/decisions/YYYY-MM-DD-<topic>.md` (created on first use) | manual | Yes |
| Session handoff | `state/dictate/HANDOFF.md` (created on first use) | session-handoff | Yes |
| Exploratory draft | `output/` | any | No |
| Scratch or pulled copy of an external page | `temp/` | any | No |

## Sources of truth
| Content | System of record | Role of this repo | Link recorded in |
|---|---|---|---|
| Code, docs, decisions | This repository | Owner record | none |
| User notes, settings, models | `~/Library/Application Support/Dictate` on each user's Mac | Not stored here | none |
| Anthropic API key | Encrypted on the user's Mac | Never stored here | none |
| Tickets and bugs | GitHub Issues on dictate | Link only | Pull request description |

## Rules for this folder
- Every Markdown file here starts with front matter (`templates/front-matter.md` in ai-standards).
- Summaries come before raw sources; raw files go in a `sources/` folder beside their summary.
