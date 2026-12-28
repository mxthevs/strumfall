# Research findings

One file per investigation, named `RES-NNN-short-slug.md`, created from the
[template](template.md) using the `research` skill.

- A finding answers one or more `RQ` items from the [backlog](../research-backlog.md).
- It reports evidence. Decisions belong in [ADRs](../../decisions/README.md).
- **Status:** Draft, Complete, or Superseded (link the replacement).
- **Confidence:** **High** means primary sources or reproduced results agree. **Medium**
  means good evidence with gaps. **Low** means indirect or conflicting evidence.
- New evidence may correct a finding. If the conclusion changes, write a new finding and
  supersede the old one, so decisions based on it stay traceable.

## Index

| ID | Title | Questions | Confidence | Status |
| --- | --- | --- | --- | --- |
| [RES-001](RES-001-target-browsers.md) | Target browsers and their capabilities | RQ-012 | High; medium for market share | Complete |
| [RES-002](RES-002-frets-on-fire-songs.md) | Frets on Fire song format | RQ-004, RQ-005 | High for the game's code | Complete |
| [RES-003](RES-003-chart-formats.md) | Chart formats: `.chart`, MIDI, and `.sng` | RQ-001 to RQ-003, RQ-008 | High for structure; medium for Clone Hero | Complete |
| [RES-004](RES-004-library-access.md) | Importing and remembering a music library | RQ-009 to RQ-011 | High for lazy reading; medium for lasting permission | Complete |
| [RES-005](RES-005-audio-and-input-timing.md) | Audio synchronization and input timing | RQ-014, RQ-016 | High for browser clocks; low for perceived delay | Complete |
| [RES-006](RES-006-rendering-options.md) | Rendering options for the note highway | RQ-018 to RQ-020 | High for runs of up to a minute; low for whole songs on the minimum tested PC | Complete |
| [RES-007](RES-007-chart-model.md) | One chart model, and where games disagree | RQ-006, RQ-007 | High for YARG; medium for other games | Complete for five-fret |
| [RES-008](RES-008-whole-game-load.md) | Files, audio, graphics, and input together | RQ-013, RQ-021, RQ-036 | High on the owner's PC; low for weaker ones | Complete for the typical PC |
| [RES-009](RES-009-storage-and-workers.md) | Storing the library index and using workers | RQ-023, RQ-024 | High for Edge and Firefox; medium for Safari | Complete |
| [RES-010](RES-010-application-stack.md) | Language, interface, build, and test tools | RQ-025 to RQ-027 | High for frame rate; medium for test tools | Complete |
| [RES-011](RES-011-reference-projects-and-licensing.md) | Reference projects, licensing, and the name | RQ-028 to RQ-030 | High for licenses; medium for the name | Complete |
| [RES-012](RES-012-serving-and-security-headers.md) | Serving the game and enforcing privacy | RQ-034, RQ-042 | High for headers; medium for hosts | Complete |
| [RES-013](RES-013-format-coverage-and-matching.md) | Covering whole formats, and matching songs | RQ-040, RQ-041 | High for coverage; low for matching | Complete |
| [RES-014](RES-014-code-checks-and-safari-audio.md) | Lint and format tools, and audio decoding in Safari | RQ-013, RQ-027 | High for the tools; medium for Safari | Complete |
| [RES-015](RES-015-player-aids-in-reference-games.md) | Lefty Flip, countdown, solos, and lyrics in Clone Hero and YARG | RQ-044 | High for YARG; medium for Clone Hero | Complete |
