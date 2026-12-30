# SPEC-006: Chart formats

- **Status:** In progress
- **Requirements:** FR-101 to FR-108, NFR-305, NFR-601, NFR-604 to NFR-606. In part: FR-021, NFR-401 (see [out of scope](#out-of-scope))
- **Related ADRs:** Accepted: [0005](../../decisions/0005-component-boundaries.md), [0006](../../decisions/0006-chart-model.md), [0007](../../decisions/0007-chart-compatibility.md), [0018](../../decisions/0018-shared-folder.md)
- **Approved:** 2026-12-30, by the owner (G7), with the recommendations D-1 to D-5 as they are. It is an early start of Phase 6, limited to this specification. The branch `phase-5-foundation` may be pushed after each increment

## Objective

Players bring charts made for other games. The game must read each of them the way its author meant it, say which parts it cannot use yet, and explain why a chart cannot be played at all.

The feasibility application already reads `.chart` and MIDI: 135 of the owner's 138 songs, and the other three have no guitar or bass ([SPEC-001](SPEC-001-feasibility-application.md)). This specification brings those readers to `src/`, adds what
they lack, and adds `.sng`. **The player sees nothing new until the library opens songs.**

## Scope

- Readers for `.chart` and MIDI, and the values of `song.ini` that change how a chart plays
- The `.sng` container
- Which file of a song holds its chart
- Tempo map, beats, and the phrases that the chart model lacks: lanes and big endings
- A list of what was recognized but not used, and of reasons why a chart cannot be read
- A row in the [compatibility matrix](../../testing/compatibility-matrix.md#by-feature) for each documented feature (FR-108)

## Out of scope

| Topic | Belongs to | How it fits in later |
| --- | --- | --- |
| Finding songs, opening files, title and artist, audio files, duplicates | The library | It passes bytes in, and gets a chart or a code back. It can read title and artist from the same values of `song.ini` |
| Reading in a worker, and progress | The library | The readers need no page, so they run in a worker unchanged |
| What lanes, big endings, and solos do while playing | Gameplay | The model holds them |
| Drums, keys, vocals, pro instruments, six frets | Later (FR-024) | They are recognized and reported |
| Lyrics (FR-036, Proposed) | Their own specification | They are reported. The chart model would need a place for them |
| Ending a song at its end marker | Nobody yet | It is reported. A song ends with its audio |
| Packages of YARG and of consoles | Not planned ([RES-003](../../research/findings/RES-003-chart-formats.md#how-guitar-hero-and-rock-band-songs-reach-players)) | |

## Functional requirements

### Reading

**The description of each format decides what is read, not the songs that we have.** The owner stressed this with the approval. `.sng` has a specification by its author, and MIDI files have the standard. `.chart`, `song.ini`, and the meaning of
notes in MIDI have no official one, so the community's documentation counts, as named in [RES-013](../../research/findings/RES-013-format-coverage-and-matching.md#scope). The samples only show whether real files bring surprises.

- **F-1:** Each format is read by its own rules into the one chart model. Nothing in the result names the format it came from.
- **F-2:** The rules are those of [ADR-0007](../../decisions/0007-chart-compatibility.md) and [RES-003](../../research/findings/RES-003-chart-formats.md#same-music-different-result), with the documentation cited there. The cases that
  [SPK-023](../../../prototypes/SPK-023-format-coverage/README.md#results) left open are settled like this:

| Case | Rule | Basis |
| --- | --- | --- |
| A tap phrase by SysEx ends exactly on a note | That note is a tap too | Documentation |
| `eighthnote_hopo` in `.chart`, one tick too far | Strum | Documentation |
| `.chart` without a resolution | Read with 192, and reported | YARG |
| MIDI file, or `.chart`, that is cut off | Refused (D-3) | Owner's decision |
| The same note starts again before it ends | Two notes (D-2) | Owner's decision |
| Notes in MIDI that are 1 to 10 ticks apart | They stay apart, and it is reported | As in the feasibility application. Only older games joined them |
| Lanes with a low velocity in MIDI | 21 to 30 counts for every difficulty, 31 to 40 for Medium and above, and 41 to 50 for Hard and above. Any other counts for Expert only | YARG, which extends the documented rule |
| Big ending | Only if all five of its notes and a `[coda]` event are there. Otherwise it is reported | Documentation |
| `.sng` of another version than 1 | Refused | The specification of the container names no version. All five samples have 1 |

  **From the comparison with the documentation on 2026-12-30.** All pages about five-fret parts, timing, events, MIDI, and `song.ini` were read
  ([version](https://github.com/TheNathannator/GuitarGame_ChartFormats/tree/3d3640574821e1f7f0ec4be70627893aa88fdff6/docs)). The readers of the feasibility application differed from it in these points. No sample shows any of them:

| Case | Rule |
| --- | --- |
| `-1` in `song.ini` | "Not set", for every number that cannot be negative. It used to switch the cutoff of sustains off |
| `eighthnote_hopo = 0` in a `.chart` | The usual distance. It used to be one tick shorter |
| `multiplier_note` other than 103 or 116 | Reported, and the usual rule counts |
| MIDI format 2, whose tracks follow each other | Refused. It used to put them on top of each other |
| Tempo or time signature outside the first MIDI track | Reported. The standard keeps them in the first |
| Markers for other instruments, exclusive events of other makers, notes on the track of events, tracks that hold only text | Reported. They used to disappear silently |
| Star power markers that another one replaces, such as those of a difficulty beside note 116 | Reported |
| `HoPo` in the `[Song]` section of a `.chart` | Reported. It was meant for a tool of Guitar Hero 3 |
| A solo whose start and end are out of order in a `.chart` | Read in the order of their ticks |
| Big ending | It must also begin at the coda or after it |

  One difference stays: a marker for all difficulties also counts for open notes. The documentation calls that invalid, but gives no other meaning to it.

- **F-3:** Of several charts in one song, this order counts: `notes.mid`, `notes.midi`, `notes.chart`, a `.chart` marked `[Y]` or `[F]`, any other `.chart`.
- **F-4:** Text is read as UTF-16 if it has that mark, otherwise as UTF-8, or as the encoding of older Windows programs if it is not valid UTF-8.
- **F-5:** FoFiX also accepts a guitar track named `Click` or `Midi Out`, and has a part of its own named `PART LEAD` (D-5). Such a track is read as lead guitar if the file has no other one. Otherwise it is reported.

### `.sng`

- **F-6:** The reader gets a function that reads a range of bytes, never the whole file. It gives the values that `song.ini` would hold, the list of the files inside, and a way to read any range of one of them, already unmasked. **Audio stays unread
  until somebody asks for it.**
- **F-7:** Files in folders inside the container keep their path. Only files at its top can be the chart, as in a song folder.
- **F-8:** A length or position that does not fit in the file is damage. The reader never reserves memory for a number that the file only claims.

### What the caller learns

- **F-9:** **A chart, or a code from a fixed list that says why there is none.** `app` has a message for each code, with what the player can do ([SPEC-002](SPEC-002-production-foundation.md#problems), F-6 and F-7). Codes never contain anything from the file.
- **F-10:** Beside a chart comes **the list of what was recognized but not used, or was guessed,** also as codes: other instruments, face-off phrases, lyrics, damaged lines, a missing resolution, and so on. **Whatever is not in the chart is on this
  list,** so nothing disappears silently.
- **F-11:** A damaged part that can be left out is left out and reported, such as one line of a `.chart`. A file that cannot be trusted as a whole is refused.
- **F-12:** Lanes and big endings are in the chart (D-4). They are also on the list until gameplay uses them, because to the player they do not work yet.

### Tempo and beats

- **F-13:** Ticks are the truth, and seconds are calculated once from the tempo map. A chart without a tempo has 120 BPM, and one without a time signature has 4/4.
- **F-14:** The beats of a chart are given for the highway, with the first of each bar marked. Each time signature begins a new bar.

## Non-functional requirements

- **N-1, no surprises:** for any bytes, the result is a usable chart or a code. Every position in a chart is a finite number that is not negative, and notes are in order.
- **N-2, time:** reading takes time in proportion to the size of the file, whatever it holds. Today it does not: with a marker on each note, 40,000 notes took 771 ms, and without markers 41 ms (typical PC, Node.js, one run each on 2026-12-30).
  A damaged or strange chart must not hold up the import of a library.
- **N-3, borders:** `chart` and `formats` are pure and import only what ADR-0005 allows. They get bytes, never files.
- **N-4, content:** all fixtures are synthetic. Results from real songs are recorded as totals only.
- **N-5, origin:** the code is ours, written from documentation. No code of the projects named here is copied.

## User scenarios

1. A folder holds a chart from Clone Hero with taps, open notes, and forced notes. All of them play as marked.
2. A Guitar Hero song has different star power on Hard and Expert. Each difficulty has its own.
3. A chart has a big ending. The player reads that this part has no effect yet, and plays the rest.
4. A download stopped halfway. The player reads that the file is cut off, and downloads it again.

## Acceptance criteria

- **AC-1:** Given one synthetic chart per documented feature of `.chart`, MIDI, and `song.ini`, and per case of F-2 to F-5, when it is read, then notes, types, lengths, phrases, times, and the list of F-10 equal a result written by hand from the
  documentation.
- **AC-2:** Given lanes and big endings, including each velocity range of F-2, then the right difficulties have them in the chart, and the list names them.
- **AC-3:** Given an `.sng` with a chart of either format, then it gives the same result as the same files in a folder. Given one with audio, then no byte of the audio is read before it is asked for, and a range of it then equals the original.
- **AC-4:** Given an `.sng` that is cut off anywhere, has another version, or claims lengths and counts that do not fit, then the result is a code, and no more bytes are requested than the file has.
- **AC-5:** Given every fixture cut off at each byte, and changed at random in a repeatable way, then N-1 holds.
- **AC-6:** Given 100,000 notes with a marker on each, then reading takes at most four times as long as for the same notes without markers.
- **AC-7:** Given each reason why a chart cannot be read, then `app` has a message for it, and the log accepts its code. Given a chart with a marker text in its names and events, then no code and no list contains that text.
- **AC-8:** Given time signatures and tempo changes, also inside a sustain and at the same tick, then beats, bars, and seconds are right. Positions stay exact through a song of 100 minutes.
- **AC-9:** Given the owner's sample songs, then old and new readers give the same notes, types, lengths, star power, and solos, except for differences that this specification names. Only totals are recorded.
- **AC-10:** Given the move is done, then no code of the readers exists twice, and the tests of the feasibility application pass with `src/`.
- **AC-11:** Given the compatibility matrix, then every documented feature has a row with its state and evidence.

## Edge cases

| Case | Behavior |
| --- | --- |
| Empty file | Refused as not being that format |
| A chart with drums only | Refused, because it has no guitar or bass |
| Several tracks for one part | In MIDI, the first one with notes counts, and it is reported. In `.chart`, a repeated section continues the first |
| A phrase or note that never ends | It is left out, and reported |
| Values of `song.ini` that are not numbers | The rule of the format is used, and it is reported |
| A position beyond 2^32 ticks | Damage |
| Two files with the same name in an `.sng` | The first one counts |
| An `.sng` without values or without a chart | It is read. Without a chart, the caller learns that there is none |

## Dependencies

- The accepted ADRs above. No new package.
- The [description of `.sng`](https://github.com/mdsitton/SngFileFormat/blob/668379942a3790c1b47ddf56b71eb3a7ada449c2/README.md) (read again on 2026-12-30). It does not say where the position of a file inside is counted from. **From the start of the
  container:** the reader of SPK-023 did that, and read all five samples.
- YARG's rule for lanes, from [its source](https://github.com/YARC-Official/YARG.Core/blob/64508923934d9b64c23595437408dcd9464e304c/YARG.Core/MoonscraperChartParser/IO/Midi/MidReader.ProcessLists.cs) (read on 2026-12-30). In `.chart`, only
  drums have lanes.
- FoFiX's names of tracks, from [its source](https://github.com/fofix/fofix/blob/f7e4e403b3324dab45983371d47656c01b6495ce/fofix/game/song/song.py) (read on 2026-12-30).

## Testing strategy

| Criterion | Test level or manual check |
| --- | --- |
| AC-1 to AC-6, AC-8 | Node.js, with synthetic files that small functions build |
| AC-7 | Node.js, and the type check, which refuses a code without a message |
| AC-9 | Agent, on this computer only, under the [rules for the owner's samples](../../research/sources.md#owner-provided-samples). It cannot run on GitHub, because the samples never leave this computer |
| AC-10 | `pnpm run verify`, and a search for each moved name |
| AC-11 | Review of the matrix against the list in [RES-013](../../research/findings/RES-013-format-coverage-and-matching.md) |

There is no manual check for the owner. **What this cannot prove:** that Clone Hero itself plays these charts the same way. Its behavior is known from community documentation only (ADR-0007).

## Open questions

### Decided by the owner

On 2026-12-30, with the approval of this specification:

| | Question | Decision | Why, and the alternative |
| --- | --- | --- | --- |
| D-1 | Build it now, before M5 is complete? | **Yes,** as an early start of Phase 6 that is limited to this specification | Only the manual checks keep M5 open, and nothing here depends on them. It is step 1 of the roadmap, and the library needs it. Alternative: do the manual round first |
| D-2 | What if the same note starts again before it ends? | **Two notes** | Nothing is lost, and the songs play as in the feasibility application. One Frets on Fire sample has 85 of them. Alternative: one note, as in YARG |
| D-3 | What if a file is cut off? | **Refuse it, and say why** | A song that stops early would look like a fault of the game. Alternative: read as far as it goes, as YARG does with MIDI |
| D-4 | Do lanes and big endings go into the chart now? | **Yes** | ADR-0006 lists them, and their rules are fresh. Gameplay then needs no change to the readers. Alternative: only report them, as today |
| D-5 | Are FoFiX's own names for tracks read? | **Yes,** as in F-5 | FR-104 and FR-108 ask for complete coverage, and it costs a few lines. No sample needs it. Alternative: report them as other tracks |

### Technical questions

| Question | Blocks | Who |
| --- | --- | --- |
| Does AC-6 stay reliable on GitHub's computers? | Nothing. It compares two times from the same run. If it varies there, steps are counted instead of time | Agent |

## Implementation plan

The evaluation that the [quality standard](../../development/code-quality.md#bringing-existing-code-to-src) asks for. Paths are below `feasibility/src/`.

| Part | Outcome | Reason | Tests that protect its behavior |
| --- | --- | --- | --- |
| `chart/tempo-map.ts`, `chart/beats.ts` | Move | Small, pure, and tested | `beats.test.ts`, `read-chart.test.ts` |
| `formats/text.ts`, `formats/song-ini.ts` | Refactor a little, then move | Right behavior. Reports become codes | `read-chart.test.ts` |
| `formats/build-chart.ts` | Refactor, then move | One function builds notes, tracks, and the chart | The same |
| `formats/chart-file.ts` | Refactor, then move | One function reads all sections, and another every kind of event | The same |
| `formats/midi-tracks.ts` | Refactor, then move | One function holds the whole reader | The same |
| `formats/midi-file.ts` | Refactor, then move | It searches all markers for each note (N-2). Lanes and endings are missing | The same, and new tests for AC-2 and AC-6 |
| `formats/result.ts` | Rewrite | It holds sentences. Production uses codes, and `app` has the words | New tests for AC-7 |
| `formats/read-chart.ts` | Refactor, then move | It must also take the chart of an `.sng` | The same |
| `.sng` of SPK-023 | Rewrite | It needs the whole file in memory, and is code of a spike | New tests for AC-3 and AC-4 |
| `library/` | Stays | See [out of scope](#out-of-scope). It uses the new readers, and turns their codes into its sentences | Its own tests |

Order: result of the old readers on the samples; tempo map and beats; text and `song.ini`; codes; `.chart`; MIDI; lanes and endings; FoFiX's names; `.sng`; matrix; and the samples again. Each step is one or more commits, with `verify` green.

### Risks

- **A rule can change without a failing test.** The hand-written cases protect it, and the samples are compared before and after.
- **The feasibility application changes with it.** Its list of songs then also names what is new in F-10.

## Results

From 2026-12-30, in Node.js on the typical PC:

| Criterion | Result |
| --- | --- |
| AC-1 to AC-5, AC-7, AC-8 | Automated tests pass |
| AC-6 | Passes. The test was tried with the old way of searching: with 20,000 notes, reading then took 10 to 14 times as long, and the test failed |
| AC-9 | All 133 song folders give the same result as the old readers: 130 are read, and three have no guitar or bass. With the five `.sng` songs, 341,489 notes are read, as many as in [SPK-023](../../../prototypes/SPK-023-format-coverage/README.md). No sample changes through the points that the documentation added, apart from what is reported |
| AC-10 | Nothing of the readers is left in the feasibility application, which passes its tests with the new ones |
| AC-11 | [Matrix](../../testing/compatibility-matrix.md#by-feature) |

**Not proven:** that the games themselves play these charts in the same way.

## Change log

| Date | Change | Approval |
| --- | --- | --- |
| 2026-12-30 | Written | |
| 2026-12-30 | Approved. Added on the owner's request: the description of each format decides, not the samples | Owner |
| 2026-12-30 | Built. Points added from the documentation, and results | Within the approval: the documentation decides |
