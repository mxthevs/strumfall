# Research backlog

Questions to answer in Phase 1 and later. None has been answered yet. Use the `research`
skill, and record each answer as a [finding](findings/README.md).

**Priority:** **P1** could invalidate the project or blocks major decisions; **P2** is needed
for Phase 2 decisions; **P3** can wait until the related work begins.

**Status:** Open, In progress, Answered (link the finding), Needs spike, or Retired.

## Suggested order

The roadmap names five high-risk questions. These items address them:

| High-risk question | Items |
| --- | --- |
| 1. Can we reliably access and manage chart libraries? | RQ-009 to RQ-012 |
| 2. Can we synchronize audio accurately enough? | RQ-014 to RQ-017 |
| 3. Can rendering reach the desired quality and performance? | RQ-018 to RQ-021 |
| 4. Can we interpret the formats correctly? | RQ-001 to RQ-008 |
| 5. Can it all coexist in one application? | RQ-024, RQ-025, RQ-036 |

Start with RQ-035, which defines what "reasonably modern" and "reasonably large" mean, and
RQ-012, which sets the target browsers. Many other answers depend on them.

## Chart formats

| ID | Question | Priority | Status |
| --- | --- | --- | --- |
| RQ-001 | How is the Clone Hero `.chart` format structured: sections, timing, BPM and time signature changes, notes, sustains, special events, and metadata? | P1 | Open |
| RQ-002 | How do MIDI-based charts encode instruments, difficulties, notes, star power, sections, and forced or special notes? | P1 | Open |
| RQ-003 | What does YARG accept, and which behaviors or extensions are specific to it? | P2 | Open |
| RQ-004 | What does a Frets on Fire song consist of, and does a `.txt` *note chart* format exist? See the note below. | P1 | Open |
| RQ-005 | What does FoFiX add to or change from Frets on Fire? | P2 | Open |
| RQ-006 | Where do formats and games disagree on meaning: HOPO thresholds, sustain cutoffs, star power, chords, open and tap notes, timing windows? | P1 | Open |
| RQ-007 | Can one domain model represent all target formats without losing meaning? | P1 | Open |
| RQ-008 | In which file types do Guitar Hero and Rock Band charts reach users, and which can we support legally and practically? Include packaged song containers. | P2 | Open |

**Note on RQ-004.** The project brief lists a "Frets on Fire .txt format". An initial look at
the source suggests a different picture. In both Frets on Fire
([`83bc070`][fof], `src/Song.py`) and FoFiX ([`f7e4e40`][fofix], `fofix/game/song/song.py`),
the song loader reads notes from `notes.mid`, and its only `.txt` input is `script.txt`. In
Frets on Fire, that file's reader accepts only timed `text` and `pic` (picture) events, not
notes. This was a brief look, not a full study, so RQ-004 should confirm it, preferably with example
files from the owner, who may have had another file type in mind.

[fof]: https://github.com/skyostil/fretsonfire/tree/83bc0709bde4af29ca5313312a7d64fad4e29c62
[fofix]: https://github.com/fofix/fofix/tree/f7e4e403b3324dab45983371d47656c01b6495ce

## Browser file access

| ID | Question | Priority | Status |
| --- | --- | --- | --- |
| RQ-009 | Which web APIs can select files and directories, and what are their limits and permission models? | P1 | Open |
| RQ-010 | How does recursive traversal behave with large, deeply nested libraries? | P1 | Open |
| RQ-011 | Can access to a library persist across sessions, and what happens when files move or permission lapses? | P1 | Open |
| RQ-012 | Which engines are the most common by PC market share, which of their browsers and versions should we target, and what fallbacks suit those that lack a needed API? See the note below. | P1 | Open |

**Note on RQ-012.** On 2026-12-25 the owner decided that targets follow the most common
engines by PC market share. Which engines and versions that means is still open, and needs a
dated market share source. It will be discussed with the owner at the start of Phase 1.

## Audio and input

| ID | Question | Priority | Status |
| --- | --- | --- | --- |
| RQ-013 | Which audio formats appear in target libraries, which can browsers decode, and what does decoding cost in time and memory? | P2 | Open |
| RQ-014 | How should playback be scheduled, and how does the audio clock relate to the animation clock? | P1 | Open |
| RQ-015 | How accurately can we synchronize and measure audio against visuals, including drift over long sessions? | P1 | Open |
| RQ-016 | What input latency and timestamp precision do keyboard and gamepad APIs provide? | P1 | Open |
| RQ-017 | How reliable is reported output latency, how should calibration work, and how do we recover from interruptions such as tab switches and device changes? | P1 | Open |

## Rendering

| ID | Question | Priority | Status |
| --- | --- | --- | --- |
| RQ-018 | Can a note highway with post-processing and particles hold 60 FPS on reference hardware? | P1 | Open |
| RQ-019 | How do Three.js, Babylon.js, PixiJS, raw WebGL, and WebGPU-based options compare on shaders, post-processing, particles, performance, maturity, extensibility, and complexity? | P1 | Open |
| RQ-020 | How available is WebGPU on our target browsers and platforms, and what are its practical limits? | P2 | Open |
| RQ-021 | What causes noticeable garbage collection pauses in this kind of application, and how can we avoid them? | P2 | Open |
| RQ-022 | What visual reference should define "sophisticated", so that rendering options can be judged against it? | P2 | Open |

## Application architecture

| ID | Question | Priority | Status |
| --- | --- | --- | --- |
| RQ-023 | Which local storage options suit the index and settings, given quotas, eviction, and durability? | P2 | Open |
| RQ-024 | Which work can run in workers, and at what cost for data transfer? | P2 | Open |
| RQ-025 | How can application UI and real-time rendering share a page without hurting frame times? | P2 | Open |
| RQ-026 | Which language, UI framework (if any), and build tooling fit the requirements? Include TypeScript. | P2 | Open |
| RQ-027 | Which test tools support our strategy, including real-browser tests? | P2 | Open |
| RQ-034 | How should the application be served, and do any needed APIs require specific security headers? | P3 | Open |

## Existing projects and licensing

| ID | Question | Priority | Status |
| --- | --- | --- | --- |
| RQ-028 | What licenses cover YARG, FoFiX, Frets on Fire, and relevant Clone Hero ecosystem projects, including bundled assets, and what obligations would reuse in a browser application create? Initial notes: [policy](../licensing/policy.md#reference-projects). | P2 | Open |
| RQ-029 | How are those projects organized, and which parts are useful as compatibility references or reusable components? | P2 | Open |
| RQ-030 | Which project license should we choose, and are there trademark, naming, or other legal obstacles? | P2 | Open |

## Performance and testing

| ID | Question | Priority | Status |
| --- | --- | --- | --- |
| RQ-031 | How can we measure frame time and profile reliably, including in automation? | P2 | Open |
| RQ-032 | How can we catch graphics regressions without fragile tests? | P3 | Open |
| RQ-033 | How can we catch performance regressions when CI hardware varies? | P3 | Open |
| RQ-035 | What reference hardware, displays, and library sizes should targets be based on? Needs owner input. | P1 | Open |
| RQ-036 | Do file access, audio, rendering, and input work together under realistic load? Needs a spike or Phase 4 evidence. | P1 | Open |
| RQ-037 | How can agents and automated tests drive real browsers on the owner's PC from WSL2, and is a Chromium-based browser needed there? See [available browsers](../testing/strategy.md#available-browsers). | P1 | Open |
