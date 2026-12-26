# SPK-023: Format coverage

- **Status:** Running
- **Questions:** RQ-040
- **Informs:** checks [ADR-0006](../../docs/decisions/0006-chart-model.md) and [ADR-0007](../../docs/decisions/0007-chart-compatibility.md)

## Hypothesis

Approved by the owner on 2026-12-26, before any code. For one synthetic chart per documented feature of `.chart`, MIDI, `song.ini`, and `.sng`:

1. the reader gives the result the documentation describes, or reports the feature,
2. the result matches YARG wherever YARG supports the feature,
3. everything needed for play fits the model of [ADR-0006](../../docs/decisions/0006-chart-model.md) without naming the source format.

Also: how many notes in the Frets on Fire samples change under the modern hammer-on rule.

### How each part is judged

Written before the first run.

| Part | Confirmed if | Refuted if |
| --- | --- | --- |
| 1 | Every case gives exactly the expected result, written by hand from the documentation, and names every feature it does not use | A case differs, and the expectation was right |
| 2 | Every case that YARG reads has the same notes, types, lengths, star power, solos, and lanes, or the difference is one that [ADR-0007](../../docs/decisions/0007-chart-compatibility.md) already decided | An undecided difference remains |
| 3 | The result has only the parts that ADR-0006 lists, and no field names a format | Something needed for play has no place |

- **The documentation** is the community's description [at commit `3d36405`](https://github.com/TheNathannator/GuitarGame_ChartFormats/tree/3d3640574821e1f7f0ec4be70627893aa88fdff6/docs), and the
  [`.sng` specification at `6683799`](https://github.com/mdsitton/SngFileFormat/blob/668379942a3790c1b47ddf56b71eb3a7ada449c2/README.md). Only string instruments with five frets, timing, and files are covered. Others must be reported.
- **YARG** is YARG.Core at commit `6450892`, run outside the repository, as in [SPK-007](../SPK-007-chart-model/README.md).
