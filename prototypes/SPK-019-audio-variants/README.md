# SPK-019: Audio variants

- **Status:** Running
- **Questions:** RQ-013
- **Informs:** [ADR-0010](../../docs/decisions/0010-audio-playback.md)

## Hypothesis

Approved by the owner on 2026-12-26, before any code:

1. Safari decodes Vorbis, Opus, and MP3 in pieces, equal to decoding the whole file to within 0.001 of full scale, with the same start and length.
2. MP3 without a LAME tag, WAV, mono, and stems with different sample rates start within 1 ms of their true position in all target browsers.
3. With decoding in pieces switched off, the fallback plays the same song.

### How each part is judged

Written before the first run.

| Part | Confirmed if | Refuted if |
| --- | --- | --- |
| 1 | In Safari, for every Vorbis, Opus, and tagged MP3 file: largest difference at most 0.001, start and length equal to the sample | Any file differs more, or cannot be decoded in pieces |
| 2 | In Edge, Firefox, and Safari, every pulse in the **recorded output** of the player is within 1 ms of the place where the generator put it | Any pulse is further away or missing |
| 3 | The output of the fallback passes the same check as part 2 for the same song | Any stem is missing, or further away |

The true position is known because a script generates the sound. Each stem has its own pulse times, so that each can be found in the mix.
**Known limit:** all MP3 files come from one or two encoders. A file without a tag does not say how much silence its encoder added, so a pass shows only
that the usual value fits these encoders.
