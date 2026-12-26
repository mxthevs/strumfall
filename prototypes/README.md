# Prototypes

Disposable technical spikes. Each one answers a specific question. They begin in Phase 3,
or earlier if a research question needs a small experiment.

## Rules

- One directory per spike: `prototypes/SPK-NNN-short-slug/`, with a `README.md` report.
- Write the hypothesis and success criteria before the code.
- Keep spikes isolated. They do not import from each other or from `src/`, and `src/` never
  imports from here. The exceptions are `shared/`, which controls the Windows browsers for all
  spikes, SPK-008, whose purpose is to combine earlier ones, and SPK-010, SPK-011, and
  SPK-013, which need the highway from SPK-006.
- Spike-only dependencies are listed in the spike's own `package.json` and installed with `pnpm install`. The licensing
  rules still apply.
- Use synthetic content only. A survey of owner samples may read `local-content/` under the
  [sample rules](../docs/research/sources.md#owner-provided-samples).
- Code is disposable. Reusing it in production needs an explicit owner decision and the normal
  quality bar.
- Keep the report after the code is no longer useful. Negative results count.

## Report template

```markdown
# SPK-NNN: Title

- **Status:** Planned, Running, or Complete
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
| [SPK-006](SPK-006-note-highway/README.md) | Note highway in three renderers | RQ-018, RQ-019 | Confirmed on the typical PC; minimum tested PC pending |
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

## Planned for Phase 3

**Draft.** ADRs refer to these spikes for what is still unproven. Hypotheses and full plans follow before Phase 2 ends, and the owner approves
them then. None has started.

| ID | Title | Tests | Questions |
| --- | --- | --- | --- |
| SPK-018 | Whole game on the minimum tested PC | Audio decoding, the chosen look, a chart, and input together | RQ-018, RQ-036 |
| SPK-019 | Audio variants | Codecs in Safari, MP3 without a LAME tag, WAV, mixed sample rates, and the fallback | RQ-013 |
| SPK-020 | Playable timing | Calibration and judgment with a real player, and unplugged headphones | RQ-015, RQ-017 |
| SPK-021 | Guitar readers | The same actions through the Gamepad API, WebHID, and WebUSB, and their delay | RQ-016, RQ-039 |
| SPK-022 | Adaptive drawing resolution | Changing the resolution during play, with shaders prepared early | RQ-018 |
| SPK-023 | Format coverage | One synthetic chart per documented feature, including `.sng` | RQ-040 |
| SPK-024 | Library life cycle | Import, restart, rescan, moved folders, and duplicates, also in Safari | RQ-010, RQ-011, RQ-041 |
| SPK-025 | Tool skeleton | A real build under the strict security policy and offline, import rules, a smoke test in Firefox, and a larger menu | RQ-026, RQ-027, RQ-034 |
