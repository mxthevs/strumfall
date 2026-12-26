# ADR-0007: Read each format by its own rules, with Clone Hero as the tie-breaker

- **Status:** Accepted
- **Date proposed:** 2026-12-26
- **Decided:** 2026-12-26, accepted by the owner
- **Supersedes / superseded by:** None

## Context

The accepted file types are folders with `.chart` or MIDI, and `.sng` (FR-105). The same data can mean different things in different
games ([RES-007](../research/findings/RES-007-chart-model.md)), and a file does not reliably say which game it was made for
(**assumption**, from the formats studied). We need one predictable answer.

## Decision drivers

- FR-101 to FR-105: charts for Clone Hero, YARG, Frets on Fire, FoFiX, Guitar Hero, and Rock Band.
- FR-107, FR-108: cover each format completely, and report what is not supported.
- FR-021, NFR-401: explain failures.
- NFR-604: no third-party code without approval.

## Considered options

### A. Rules by format, one tie-breaker

Each adapter applies the documented rules of its format, then the overrides in `song.ini`. Where games disagree, the documented Clone Hero
behavior applies. Predictable and testable. Some older songs will play slightly differently from their original game.

### B. Rules by source game

Guess the game, or ask the player, and use that game's rules. Closest to the original when the guess is right. A wrong guess changes notes
without an explanation, and every rule must be tested for each game.

### C. Use an existing reader

scan-chart is written in TypeScript and is under MIT. YARG.Core is tested by many players, but it is LGPL-3.0 and written in C#. Either saves
work, but needs approval under G4 or G3, and our own reader already matched YARG on every note compared.

## Decision

Take option A with our own code:

- **Two adapters,** `.chart` and MIDI. Frets on Fire and FoFiX songs are MIDI ([RES-002](../research/findings/RES-002-frets-on-fire-songs.md)).
  The `.sng` reader opens the container and hands its chart to one of them.
- **Each adapter returns a chart and a report,** or an error the player can understand. The report lists instruments and features that were
  recognized but not used. Damaged input is an expected case.
- **Star power in MIDI,** in this order:
  1. `multiplier_note` or `star_power_note` in `song.ini` decides between 116 and 103.
  2. Otherwise, use 116 for every difficulty if it is present. 103 then marks solos.
  3. Otherwise, use the marker of each difficulty: 67, 79, 91, and 103 for Expert.
  4. A difficulty without its own marker uses 103.
- **Hammer-ons in Frets on Fire songs** follow the modern rule, not that game's own.

## Rationale

B depends on knowing something that the files do not say. A gives the same result every time, and `song.ini` remains the way for a song to
ask for something else, as 49 of the 58 Guitar Hero samples do.

Steps 3 and 4 combine two findings. Documentation says that 103 counts as star power when 116 is absent [S1], and that Guitar Hero 1 and 2
use 103 as the **Expert** marker of a set of four [S2]. So the two fit together. Using the markers of the lower difficulties goes beyond
what the documentation asks of modern games.

## Consequences

- **Positive:** one rule set to test, and no question to the player.
- **Negative:** some notes in Frets on Fire songs need a strum where that game did not, or the other way round. In the samples, a quarter of the notes become strums, so these songs get harder.
  Songs with both kinds of star power marker lose the differences between difficulties, which existed in 18 of 66 comparisons.
- **Revisit if:** playing Frets on Fire songs feels wrong to the owner, or Clone Hero is seen to behave differently from its documentation.

## Supporting evidence

RES-002, RES-003, RES-007, [RES-013](../research/findings/RES-013-format-coverage-and-matching.md), and
[SPK-007](../../prototypes/SPK-007-chart-model/README.md).

[SPK-023](../../prototypes/SPK-023-format-coverage/README.md) read 88 synthetic charts, one per documented feature:

- All gave the documented result, including the star power order above and `.sng` songs.
- Nine rare cases differ from YARG in a way that nobody had decided. They do not change this decision. The report proposes an answer for each, for the specification of the adapters.
- In the Frets on Fire samples, 5,363 of 20,925 guitar notes, over all difficulties, become strums under the modern rule, and 9 become hammer-ons.

**Unverified:**

- Clone Hero's real behavior. It is known from community documentation only, and can be checked only by playing it.

## References

| ID | Source | Accessed |
| --- | --- | --- |
| S1 | [Chart formats: MIDI five-fret](https://github.com/TheNathannator/GuitarGame_ChartFormats/blob/3d3640574821e1f7f0ec4be70627893aa88fdff6/docs/Chart-File-Formats/mid-format/Tracks/5-Fret-Guitar.md) | 2026-12-26 |
| S2 | [Chart formats: Guitar Hero 1 and 2](https://github.com/TheNathannator/GuitarGame_ChartFormats/blob/3d3640574821e1f7f0ec4be70627893aa88fdff6/docs/Implementation-Specific/Guitar-Hero-1-and-2/MIDI-Tracks/Guitar.md) | 2026-12-26 |
