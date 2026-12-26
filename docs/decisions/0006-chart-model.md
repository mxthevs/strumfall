# ADR-0006: One chart model with every format rule already applied

- **Status:** Accepted
- **Date proposed:** 2026-12-26
- **Decided:** 2026-12-26, accepted by the owner
- **Supersedes / superseded by:** None

## Context

`.chart` and MIDI describe the same music with different default rules ([RES-003](../research/findings/RES-003-chart-formats.md)). Gameplay
and rendering need one form of a chart. This decision covers five-fret string parts (FR-024).

## Decision drivers

- FR-106, NFR-601: new formats without changes to gameplay or rendering.
- FR-101 to FR-105: charts play as intended.
- FR-107, FR-108: nothing recognized may disappear silently.
- NFR-203: positions stay exact through a whole song.

## Considered options

### A. One model, rules applied while reading

Gameplay sees "this note is a HOPO", never why. Verified: position, frets, type, and length matched YARG for all 286,716 notes in 133 songs
([RES-007](../research/findings/RES-007-chart-model.md)). The original markers are gone, so changing a rule means reading the file again.
That takes 14 to 35 ms for 20,000 notes on the typical PC.

### B. One model that also keeps the original markers

Rules could change without reading again. It means more data, and two versions of the truth, for a need nobody has shown.

### C. One model per format

Nothing is converted. Every later part would have to know every format, against FR-106.

## Decision

Take option A:

| Part | Holds |
| --- | --- |
| Chart | Resolution, tempo map, time signatures, sections, offset to the audio, tracks |
| Track | Instrument, difficulty, notes, phrases |
| Note | Tick, type (strum, HOPO, or tap), and a length **for each fret**, with open as its own fret |
| Phrase | Kind, start, and end, with the end excluded. Kinds: star power, solo, trill lane, tremolo lane, big ending |

- **Ticks are the truth.** Seconds are calculated once from the tempo map when a chart is loaded, and kept beside the ticks.
- **Phrases belong to a track,** so star power can differ between difficulties, as in Guitar Hero 1 and 2.
- **A loaded chart never changes.** What the player hit belongs to `gameplay`.
- **The timing window is not in the chart.** It is a gameplay setting.
- **Metadata,** such as title and artist, belongs to the library.
- **Everything recognized but not in the model** goes into the adapter's report ([ADR-0007](0007-chart-compatibility.md)).

Including a phrase kind means that it is read. Whether it affects play is decided by the gameplay specification.

## Rationale

A is the only option that keeps formats out of gameplay without storing more than is needed, and it is the one that was tested.

## Consequences

- **Positive:** gameplay and rendering are written once.
- **Negative:** a mistake in an adapter cannot be seen from the model alone; it needs comparison tests.
- **Revisit if:** another instrument does not fit. Drums, keys, and vocals were not studied.

## Supporting evidence

RES-007, [RES-013](../research/findings/RES-013-format-coverage-and-matching.md), and
[SPK-007](../../prototypes/SPK-007-chart-model/README.md).

[SPK-023](../../prototypes/SPK-023-format-coverage/README.md) confirmed it for 88 synthetic charts, one per documented feature, including those missing from the samples and the three lane and ending phrases. The end marker
is reported, not kept, so a song ends with its audio.

## References

[ADR-0005](0005-component-boundaries.md) places the model in `src/chart`.
