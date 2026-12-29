# System overview

**Status: agreed** on 2026-12-26, except where a linked decision is still Proposed. This page says what each domain is responsible for.
Folders and allowed imports are in [ADR-0005](../decisions/0005-component-boundaries.md). Helpers that belong to no domain are in
`shared` ([ADR-0018](../decisions/0018-shared-folder.md)).

## Domains

| Domain | Responsible for | Not responsible for |
| --- | --- | --- |
| **Format adapters** | Recognizing and parsing one chart format; converting it to the domain model; reporting problems | Gameplay rules, file access |
| **Chart domain model** | Format-independent notes, timing, sections, and phrases | How any format encodes them |
| **Music library** | Discovery, metadata, duplicates, indexing, rescanning, the setlist | Parsing details, storage mechanisms |
| **File access and persistence** | Reading user files, permissions, stored index and settings | What the content means |
| **Audio** | Decoding, playback, mixing, and song time | Hit judgment, visuals |
| **Input** | Turning device events into timestamped game actions; bindings | Deciding whether an action is a hit |
| **Gameplay simulation** | Hits, sustains, combo, score, star power | Drawing, device APIs |
| **Rendering** | The highway, HUD, effects, and themes, drawn from simulation state | Changing game state |
| **Application UI** | Menus, setlist, settings, and flow between screens | Gameplay rules |
| **Configuration** | Preferences, calibration values, and customization data | Applying them inside other domains |

## Conceptual flow

```text
User files -> File access -> Format adapters -> Domain model -> Library -> Setlist UI
                                                     |
                                                     v
Input (timestamped) ---------------------> Gameplay simulation ---> Rendering
                                                     ^                  ^
Audio (song time) -----------------------------------+------------------+
```

## Intended properties

These are hypotheses to test, except where a Confirmed requirement is cited.

- Adding a format means adding an adapter (FR-106, NFR-601).
- Simulation runs from song time and timestamped input alone, so it can be tested without a
  browser (NFR-605).
- Audio provides the time reference that rendering and judgment follow (RQ-014).
- Expensive import work can run away from the main thread (RQ-024).

## Open architectural questions

- Can the [chart model](../decisions/0006-chart-model.md), agreed for five-fret tracks, also hold other instruments?
  ([RES-007](../research/findings/RES-007-chart-model.md))
- How do the UI and the renderer share the page and the frame budget? (RQ-025)
