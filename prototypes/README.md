# Prototypes

Disposable technical spikes. Each one answers a specific question.

**Only the reports are here.** The code of SPK-001 to SPK-025 left `main` on 2026-12-29, as the
[roadmap](../docs/development/roadmap.md#cleanup-before-production-code) describes. It stays available at the tag
[`spikes-final`](https://github.com/mxthevs/strumfall/tree/spikes-final/prototypes), and each report links to its folder there.
To run a spike again, check the tag out in its own folder:

```bash
git worktree add ../strumfall-spikes spikes-final
```

## Rules

- One directory per spike: `prototypes/SPK-NNN-short-slug/`, with a `README.md` report.
- Write the hypothesis and success criteria before the code.
- Keep spikes isolated. They do not import from each other or from `src/`, and `src/` never
  imports from here.
- Spike-only dependencies are listed in the spike's own `package.json`. Add its folder to
  `pnpm-workspace.yaml` while it runs. The licensing rules still apply.
- Use synthetic content only. A survey of owner samples may read `local-content/` under the
  [sample rules](../docs/research/sources.md#owner-provided-samples).
- Code is disposable. Reusing it in production needs an explicit owner decision and the
  [evaluation for production code](../docs/development/code-quality.md#bringing-existing-code-to-src).
- Keep the report after the code is no longer useful. Negative results count.
- Update **Last result** whenever a run or an owner check adds a result, not when only the wording changes. Git already dates every edit. A report may be outdated if the browsers,
  packages, or hardware under Environment have changed since that date. Repeat the test before relying on it for a new decision.
- When a spike is complete and nothing uses its code, remove the code and keep the report, with a link to the last commit that has it.

## Report template

```markdown
# SPK-NNN: Title

- **Status:** Planned, Running, or Complete
- **Last result:** YYYY-MM-DD, the date of the newest result below
- **Questions:** RQ-NNN
- **Informs:** ADR-NNNN

## Hypothesis
A falsifiable statement and the measurable result that would confirm or refute it.

## Environment
Hardware, operating system, browser and version, display, and tool versions.

## Implementation
What was built, and what was simplified.

## Test procedure
Steps and commands that let someone else repeat it.

## Results
Actual output and measurements, including failures.

## Limitations
What the results do not show.

## Conclusion
Confirmed, refuted, or inconclusive, and why.

## Follow-up work
New questions, ADR updates, and whether to keep the code.
```

## Index

| ID | Title | Questions | Conclusion |
| --- | --- | --- | --- |
| [SPK-001](SPK-001-windows-browser-access/README.md) | Control Windows browsers from WSL2 | RQ-037 | Confirmed |
| [SPK-002](SPK-002-corpus-survey/README.md) | Survey the owner's sample songs | RQ-001, RQ-002, RQ-008 | Samples match the documented formats |
| [SPK-003](SPK-003-library-import/README.md) | Import a large library lazily | RQ-009 to RQ-011 | Confirmed |
| [SPK-004](SPK-004-owner-checks/README.md) | Checks that need the owner | RQ-009, RQ-011, RQ-016 | Folder memory works; Edge sees the guitar only through WebHID |
| [SPK-005](SPK-005-audio-timing/README.md) | Audio clock and scheduling accuracy | RQ-014, RQ-015 | Confirmed |
| [SPK-006](SPK-006-note-highway/README.md) | Note highway in three renderers | RQ-018, RQ-019 | Confirmed on the typical PC and the minimum tested PC |
| [SPK-007](SPK-007-chart-model/README.md) | One model for all chart formats | RQ-006, RQ-007 | Confirmed for five-fret tracks |
| [SPK-008](SPK-008-whole-game/README.md) | Files, audio, graphics, and input together | RQ-036, RQ-013, RQ-015 | Confirmed on the typical PC |
| [SPK-009](SPK-009-storage-and-workers/README.md) | Library index storage and workers | RQ-023, RQ-024 | Confirmed |
| [SPK-010](SPK-010-ui-and-build/README.md) | Interface frameworks beside the highway | RQ-025, RQ-026 | Confirmed on the typical PC |
| [SPK-011](SPK-011-test-tools/README.md) | Test tools | RQ-027, RQ-031 to RQ-033 | Vitest and Playwright work; frame time is unreliable on busy or weak computers |
| [SPK-012](SPK-012-vorbis-and-mp3/README.md) | Ogg Vorbis and MP3 in pieces | RQ-013 | Confirmed |
| [SPK-013](SPK-013-webgpu/README.md) | The highway on WebGPU | RQ-020 | Works, but brings no benefit yet; our shaders need rewriting |
| [SPK-014](SPK-014-interruptions/README.md) | Hiding the game and changing the audio output | RQ-017 | Confirmed; a real unplugged device is untested |
| [SPK-015](SPK-015-security-headers/README.md) | Security headers that enforce local-only content | RQ-034 | Confirmed |
| [SPK-016](SPK-016-interface-mockups/README.md) | Interface mockups | RQ-043 | The owner chose the neck HUD and the big type menus |
| [SPK-017](SPK-017-moving-interface/README.md) | Moving interface | RQ-043 | The owner chose this design; details may change during development |
| [SPK-018](SPK-018-minimum-pc/README.md) | Whole game on the minimum tested PC | RQ-018, RQ-036 | Drawing and playback hold on the minimum tested PC; refuted as written, because the song clock missed its limit in one of four cases; memory not measured there |
| [SPK-019](SPK-019-audio-variants/README.md) | Audio variants | RQ-013 | Works in all target browsers if decoder delays are measured; refuted as written |
| [SPK-020](SPK-020-playable-timing/README.md) | Playable timing | RQ-015, RQ-017 | Refuted as written; with sound and pictures together, three of four setups pass |
| [SPK-021](SPK-021-guitar-readers/README.md) | Guitar readers | RQ-016, RQ-039 | All three readers work; WebHID and WebUSB need a worker; Edge forgets the guitar after a restart |
| [SPK-022](SPK-022-adaptive-resolution/README.md) | Adaptive drawing resolution | RQ-018 | Confirmed on the minimum tested PC; refuted on the MacBook, where a short measurement does not hold for whole songs |
| [SPK-023](SPK-023-format-coverage/README.md) | Format coverage | RQ-040 | Every documented feature is read and fits the model; nine rare cases differ from YARG |
| [SPK-024](SPK-024-library-life-cycle/README.md) | Library life cycle | RQ-010, RQ-011, RQ-041 | Changes are recognized in Edge, Firefox, and Safari; Firefox sometimes needs over a second to list 5,000 songs after a restart |
| [SPK-025](SPK-025-tool-skeleton/README.md) | Tool skeleton | RQ-026, RQ-027, RQ-034 | WebRTC gets around the security headers, so ADR-0015 now removes it; the rest holds |

## Planned for Phase 3

**Status: approved** by the owner on 2026-12-26. The [index](#index) shows which have started. The owner allowed an early start on
2026-12-26, for [the parts that do not need the minimum tested PC](#what-can-start-without-the-minimum-tested-pc). Each one tests what the
[ADRs](../docs/decisions/README.md) list as unverified. The numbers below judge the spikes; they are not
[performance budgets](../docs/testing/performance-budgets.md).

| Order | ID | Title | Questions | Decides |
| --- | --- | --- | --- | --- |
| 1 | SPK-018 | Whole game on the minimum tested PC | RQ-018, RQ-036 | ADR-0010, ADR-0017; checks ADR-0001 |
| 2 | SPK-022 | Adaptive drawing resolution | RQ-018 | ADR-0017 |
| 3 | SPK-019 | Audio variants | RQ-013 | ADR-0010 |
| 4 | SPK-021 | Guitar readers | RQ-016, RQ-039 | ADR-0012 |
| 5 | SPK-020 | Playable timing | RQ-015, RQ-017 | ADR-0011 |
| Any time | SPK-023 | Format coverage | RQ-040 | Checks ADR-0006 and ADR-0007 |
| Any time | SPK-024 | Library life cycle | RQ-010, RQ-011, RQ-041 | Checks ADR-0013 and ADR-0014 |
| Any time | SPK-025 | Tool skeleton | RQ-026, RQ-027, RQ-034 | Checks ADR-0002, 0003, 0005, 0008, 0009, and 0015 |

The first five go from the largest risk to the smallest, and SPK-020 needs working playback and input. A failed spike reopens the decision it checks.

**Exceptions to the isolation rule:** SPK-018, SPK-020, and SPK-022 reuse code from SPK-008 and SPK-017, because they test those parts together.
**Packages** are limited to those of accepted or proposed ADRs, in each spike's own `package.json`. SPK-025 also downloads Playwright's own Firefox.

### What can start without the minimum tested PC

| Spike | Can start | Waits for the minimum tested PC |
| --- | --- | --- |
| SPK-019, SPK-020, SPK-021, SPK-023, SPK-024, SPK-025 | All of it | Nothing |
| SPK-022 | The mechanism, the MacBook at 2560×1440, early shaders in Safari, and the cost of each effect | The runs there, and with them the final steps and limits |
| SPK-018 | The hosted check page, the test itself, and runs on the typical PC and the MacBook | The runs there, which decide its hypothesis |

So ADR-0011 and ADR-0012 could be decided early. The runs on the minimum tested PC were made on 2026-12-28. They do not question ADR-0017.

### Tests on the minimum tested PC

Tests there run from a private hosted page, or from the published game once it exists. So:

- **No guitar is tested there.** SPK-021 no longer includes it.
- **Hosted pages have limits.** By the host's own rules, workers run, but service workers and WebRTC do not. Its rules do not mention audio worklets, audio
  decoding, controllers, or isolation headers.

### SPK-018: Whole game on the minimum tested PC

- **Hypothesis:** in Chrome and Firefox on the minimum tested PC, a five minute song with eight stereo stems, the chosen look, a dense chart, and simulated key presses
  runs together at one fixed resolution of at least 1280×720, with:
  1. at least 60 FPS and fewer than 1% late frames,
  2. no late audio piece, with decoding in a worker,
  3. 99% of song clock readings within 2 ms of the audio clock,
  4. no lasting rise in memory after the first minute.
- **Content:** synthetic stems, made as Vorbis and as Opus. Repeated on the MacBook in Safari and Chrome.
- **Delivery:** a private hosted page that saves its own report. **First step:** a small page that checks whether audio worklets, audio decoding, and workers run
  there, and whether the page is isolated. If something essential is missing, this spike waits for a published build, which needs its own approval (G5).
- **Limit:** without isolation headers, timers are coarser than in the real game, so the report must state their precision.
- **Owner:** opens the page on both computers. Agents cannot reach them.

### SPK-019: Audio variants

- **Hypothesis:**
  1. Safari decodes Vorbis, Opus, and MP3 in pieces, equal to decoding the whole file to within 0.001 of full scale, with the same start and length.
  2. MP3 without a LAME tag, WAV, mono, and stems with different sample rates start within 1 ms of their true position in all target browsers.
  3. With decoding in pieces switched off, the fallback plays the same song.
- **Content:** synthetic clicks and tones, whose exact positions are known.
- **Owner:** runs it in Safari. More real MP3 files would help, because encoders differ.

### SPK-020: Playable timing

- **Hypothesis:**
  1. After calibration, a player who strums on the beat is judged within 10 ms of zero on average, on each of the owner's computers (RQ-015).
  2. The same holds with sound only and with pictures only, which confirms how [ADR-0011](../docs/decisions/0011-song-clock.md) combines the two results.
  3. Three calibrations in a row differ by less than 10 ms.
  4. Unplugging headphones during a song either keeps the audio clock running or reports a change, so the game can pause and continue from the same
     position (RQ-017).
- **Owner:** plays, and unplugs headphones. Wireless headphones would be a useful extra.

### SPK-021: Guitar readers

- **Hypothesis:**
  1. The Gamepad API, WebHID, and WebUSB give the same actions for every fret, chord, strum, and whammy movement, and never count a press twice.
  2. With the page kept busy for 10 ms in every frame, 99% of press times differ by less than 4 ms from those read in a worker. If not, WebHID and WebUSB
     move to a worker.
  3. Calibration results differ by less than 10 ms between the readers.
  4. All of it works under our security headers, and the browser remembers the guitar after a restart.
- **Not covered:** the guitar on Linux, which nobody has tried yet.
- **Owner:** plays the guitar on Windows and the MacBook. Another guitar model would show whether assigning controls is enough.

### SPK-022: Adaptive drawing resolution

- **Hypothesis:**
  1. Changing the resolution during play causes no gap longer than two frames of a 60 Hz display (33 ms).
  2. The resolution chosen by a measurement of at most two seconds holds 60 FPS for a three minute song in five of five runs, on the MacBook at 2560×1440 and on
     the minimum tested PC.
  3. Preparing all shaders early removes gaps above 50 ms in Safari.
- **Also:** the frame time that each part of the look costs, as input for the graphics quality levels.
- **Delivery:** on the minimum tested PC, a private hosted page, as in SPK-018.
- **Owner:** runs it on both computers, and says whether a change of resolution is visible.

### SPK-023: Format coverage

- **Hypothesis:** for one synthetic chart per documented feature of `.chart`, MIDI, `song.ini`, and `.sng`:
  1. the reader gives the result the documentation describes, or reports the feature,
  2. the result matches YARG wherever YARG supports the feature,
  3. everything needed for play fits the model of [ADR-0006](../docs/decisions/0006-chart-model.md) without naming the source format.
- **Also:** count how many notes in the Frets on Fire samples change under the modern hammer-on rule.
- **Owner:** optional. Playing a few of the synthetic charts in Clone Hero would show its real behavior.

### SPK-024: Library life cycle

- **Hypothesis:** with a generated library, in every target browser as far as it allows:
  1. After a browser restart, 5,000 songs are listed in under one second.
  2. Added, changed, removed, duplicated, and moved songs are all recognized, none is lost, and each problem is explained.
  3. Selecting the same folder again reads only changed songs.
  4. On Windows, new songs whose `song.ini` is hidden are marked incomplete, never imported with guessed rules.
- **Owner:** the real folder dialog in Firefox, and Safari. A slow or external disk would be a useful extra.

### SPK-025: Tool skeleton

- **Hypothesis:** a small build with every accepted tool:
  1. runs under the headers of [ADR-0015](../docs/decisions/0015-serving-and-privacy.md) without a policy violation, with a worker, a worklet, and the chosen song list
     in Preact,
  2. starts without a network after the first visit, and a new version waits for the next visit,
  3. lets none of the six earlier ways nor WebRTC send data out,
  4. fails for each deliberate violation of a border, a file name, or a type,
  5. passes the same smoke test 20 times in a row in Playwright's Chromium and Firefox,
  6. lets the song list be used with a guitar or controller alone.
- **Owner:** opens the build in Safari on the MacBook, from a small local server, and judges the guitar navigation.
