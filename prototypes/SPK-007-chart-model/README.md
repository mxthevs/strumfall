# SPK-007: One model for all chart formats

- **Status:** Complete for five-fret tracks
- **Last result:** 2026-12-25
- **Code:** [at the tag `spikes-final`](https://github.com/mxthevs/strumfall/tree/spikes-final/prototypes/SPK-007-chart-model). The commands below work only there
- **Questions:** RQ-006, RQ-007
- **Informs:** [RES-007](../../docs/research/findings/RES-007-chart-model.md)

## Hypothesis

One model can hold five-fret tracks from `.chart` and MIDI without losing meaning, if each reader applies
its own format's rules first. Confirmed if a reader written from the documented rules agrees with YARG's
own parser on at least 99.9% of the notes in the owner's samples, and every remaining difference has a
known cause.

## Environment

2026-12-25: Ubuntu 26.04 on WSL2, Node.js 26.15.1. YARG.Core at commit `6450892`, built with .NET 10 outside
the repository. Edge 159 and Firefox 162.0.2 for timing. 133 of the owner's songs: 47 `.chart` and 86 MIDI.
This spike reads real songs under the
[owner sample rules](../../docs/research/sources.md#owner-provided-samples), and prints totals only.

## Implementation

- `read.mjs` reads both formats into one model and works out strum, HOPO, tap, sustains, star power, and
  solos. It was written from the documented rules. YARG's code was read to learn its behavior; none was copied.
- `compare.mjs` compares the result with files from `ChartDump`, a tool in YARG's own repository.
- Only five-fret guitar and bass are read.

## Test procedure

1. Get YARG.Core at the commit above and build its `ChartDump` project.
2. Run `ChartDump --batch <songs folder> <output folder>`. Keep the output outside the repository, because it
   contains song content.
3. Run the comparison, which takes about a second:

```bash
node prototypes/SPK-007-chart-model/compare.mjs <output folder>
```

## Results

| Compared | `.chart` | MIDI |
| --- | --- | --- |
| Songs | 47 | 86, of which 83 have five-fret tracks |
| Tracks | 244 | 351 |
| Notes (a chord counts once) | 126,243 | 160,473 |
| Different position, frets, type, or length | **0** | **0** |
| Different star power or solo | 0 | 1,369 notes in 3 songs |
| Different tempo map | 0 | 1 song |
| Different time signatures | 0 | 3 songs |

Causes of the differences:

- **Star power:** three Frets on Fire songs use note 103 and have no note 116. We treat 103 as star power, as
  the community documentation advises. YARG treats it as a solo unless `song.ini` says otherwise.
- **Tempo:** one song repeats the same tempo three times at the start, and YARG drops the repeats.
- **Time signature:** three songs have none, and YARG fills in 4/4.

To check that the comparison notices mistakes, rules were broken on purpose:

| Broken rule | Notes that became different |
| --- | --- |
| No sustain cutoff in MIDI | 123,835 |
| `song.ini` HOPO settings ignored | 142 |
| A note after a chord containing it, MIDI rule off | 120 |
| The same rule applied to `.chart` | 55 |
| Solo end excluded in `.chart` | 15 |
| MIDI's HOPO distance used for `.chart` | 13 |
| MIDI HOPO distance without its extra tick | **0** |

The first version of `compare.mjs` reported every length as different, because it misread YARG's fret
numbers. That was a fault in the comparison, not in the reader.

Reading a generated chart of 20,000 notes (333 KB) took a median of 14 ms in Edge and 35 ms in Firefox.

## Limitations

- It shows agreement with **YARG**, not with Clone Hero, Frets on Fire, or FoFiX.
- `ChartDump` handles `song.ini` separately from the game and skips some settings, so a few overrides were
  not compared.
- No sample note depends on the extra tick in the MIDI HOPO distance, so that rule is untested.
- The five `.sng` samples were not compared, because the tool reads folders only.
- Drums, vocals, keys, six-fret, and pro instruments were not read.

## Conclusion

**Confirmed for five-fret tracks.** The readers agree on every note's position, frets, type, and length, and
every remaining difference has a known cause.

## Follow-up work

- Turn the broken rules above into synthetic tests when the real readers are written.
- Keep `compare.mjs` as a reference for that work.
