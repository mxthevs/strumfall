# SPK-023: Format coverage

- **Status:** Complete
- **Last result:** 2026-12-26
- **Code:** [at the tag `spikes-final`](https://github.com/mxthevs/strumfall/tree/spikes-final/prototypes/SPK-023-format-coverage). The commands below work only there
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

## Environment

2026-12-26: Ubuntu 26.04 on WSL2, Node.js 26.15.1, YARG.Core at `6450892` built with .NET 10. The real songs were read under the
[owner sample rules](../../docs/research/sources.md#owner-provided-samples), and only totals were printed.

## Implementation

| File | Contents |
| --- | --- |
| `cases.mjs` | 88 synthetic charts with their expected results: 29 for `.chart`, 35 for MIDI, 18 for `song.ini`, and 6 for `.sng` |
| `build.mjs` | Builds the files |
| `read.mjs` | The experimental readers, extended from SPK-007. Written from the documentation, no code copied |
| `run.mjs` | Compares the results with the documentation and with YARG |
| `samples.mjs` | Totals over a folder of real songs |

YARG's tool skips three settings that the game itself applies: `sustain_cutoff_threshold`, `multiplier_note`, and `hopofreq`. Our local copy of the tool was extended with YARG's own rules for them,
and with a listing of `.sng` contents. That copy stays outside the repository.

## Test procedure

```bash
node prototypes/SPK-023-format-coverage/run.mjs
```

For part 2, add the folder with the built `ChartDump`. For the totals, run `samples.mjs` with a folder of songs.

## Results

**Part 1: 88 of 88 cases as documented.** Because nothing failed at first, 15 rules were broken on purpose, one at a time, such as the force marker, the end of a solo, star power per difficulty, the
mask of `.sng`, and the preferred file. **Each was noticed** by at least one case.

**Part 2:** of 86 comparable cases, 75 are the same in YARG, 2 differ as ADR-0007 decided, and 9 differ in another way. Two cases could not be compared.
One of the nine is only a missing feature in YARG, described below the table. The other eight, with a proposal for each:

| Case | Documentation, and our reader | YARG | Proposal |
| --- | --- | --- | --- |
| A tap phrase by SysEx ends exactly on a note | That note is a tap too | It is not | Follow the documentation, which describes the games that introduced it. None of 21 such phrases in the sample folders ends on a note |
| `eighthnote_hopo` in `.chart`, 97 of 192 ticks | Strum: the distance is an eighth note, 96 | Hammer-on: it adds a tick | Follow the documentation |
| Lanes with a velocity of 40 | Expert only; 41 to 50 also means Hard | Also Hard and Medium, and 21 to 30 means every difficulty | Follow YARG, which extends the documented rule |
| Big ending without the `[coda]` event | Reported, not used | Used | Follow the documentation |
| The same note starts again before it ends | Two notes. The documentation does not mention it | One note | Open. It decides whether a note is played once or twice |
| `.chart` without a resolution | Refused, because it is required | Read with 192 | Follow YARG and report it. 192 is the usual value |
| MIDI file that is cut off | Refused | Read as far as it goes | Open: a clear error, or a song that stops early |
| `.sng` with a newer version | Refused | Opened, the version is not checked | Refuse. A newer version may mean something else |

YARG does not support a format 0 MIDI file, which our reader reads. That is not counted as a difference.

As decided in ADR-0007, note 103 without 116 is star power for us and a solo for YARG, and each difficulty may have its own star power.

**Part 3: nothing outside the model,** and no field names a format. The end marker is reported and not kept, so a song ends with its audio. If a feature specification wants a song to end at the marker, the model
needs a place for it.

**Real songs** (138, totals only):

- **All 135 songs with guitar or bass are read.** The other 3, from the Frets on Fire group, have drums only and are refused with a clear message.
- **Frets on Fire's hammer-ons:** of 20,925 lead guitar notes in that group, over all difficulties, 10,033 are hammer-ons under that game's rule and 4,679 under the modern one. **5,363 become strums, a quarter of all notes,** 5,149 because the old rule
  measures from the end of the previous note, and 214 because chords are strummed today. Nine become hammer-ons. So these songs get clearly harder than they were in that game.

## Limitations

- The documentation is the community's. Whether **Clone Hero** agrees was not tested.
- Several `.chart` files in one folder, and comments in `song.ini`, could not be compared, because YARG's tool does not cover them.
- **Track names:** FoFiX also accepts `PART LEAD`, `Click`, and `Midi Out`, and Frets on Fire reads the first two tracks whatever they are called
  ([FoFiX](https://github.com/fofix/fofix/blob/f7e4e403b3324dab45983371d47656c01b6495ce/fofix/game/song/song.py), [RES-002](../../docs/research/findings/RES-002-frets-on-fire-songs.md)). Neither our reader nor YARG does. No
  sample needs it.
- Chart files only. The other audio types were tested in [SPK-019](../SPK-019-audio-variants/README.md).

## Conclusion

1. **Confirmed.**
2. **Refuted as written:** eight differences were not decided before. All are rare cases, none appears in a comparison of the samples ([SPK-007](../SPK-007-chart-model/README.md)), and none changes the design.
3. **Confirmed.**

ADR-0006 and ADR-0007 hold. The proposals in the table belong in the specification of the format adapters.

## Follow-up work

- Turn `cases.mjs` into fixtures when the real adapters are written.
- Optional: the owner plays the doubtful cases in Clone Hero.
