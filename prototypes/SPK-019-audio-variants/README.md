# SPK-019: Audio variants

- **Status:** Complete
- **Last result:** 2026-12-26
- **Code:** [at the tag `spikes-final`](https://github.com/mxthevs/strumfall/tree/spikes-final/prototypes/SPK-019-audio-variants). The commands below work only there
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

## Environment

2026-12-26: Windows 11, Ryzen 5 5600X. Edge 159 and Firefox 162.0.2, headless. Node.js 26.15.1 on WSL2. Files encoded with ffmpeg 8.0.1
from Ubuntu's packages, with its encoders libvorbis, libopus, LAME, and Shine. Safari 26.2 on the owner's MacBook, three runs.

## Implementation

| File | Contents |
| --- | --- |
| `signal.mjs` | The test sound: twelve short pulses per channel at known times over a quiet hum, and the search for them |
| `variants.mjs` | 14 files and the four songs made from them |
| `make-audio.mjs` | Encodes the files into `audio/`, which Git ignores |
| `stems.mjs` | Reads Ogg Vorbis, Ogg Opus, MP3, and WAV in pieces, cuts known delays, and converts the sample rate |
| `decoder.worker.mjs`, `player.worklet.mjs` | Decode in a worker, three seconds ahead, and mix in the audio worklet |
| `delays.mjs` | Measures what the browser's decoders do at the start of a file, with two known sounds |
| `safari-rule.mjs`, `run-click.mjs` | Run the page in Edge with Safari's rule for starting sound imitated |
| `listen.html`, `listen.mjs`, `run-listen.mjs` | A listening check for crackling, with a pure tone |
| `safari-decoding.mjs`, `run-imitated.mjs` | Run all checks in Edge with Safari's decoding imitated |

Pages are served with the headers of [ADR-0015](../../docs/decisions/0015-serving-and-privacy.md). The audio runs at the rate of the first stem. The fallback
decodes each file as a whole with `decodeAudioData`.

## Test procedure

```bash
node prototypes/SPK-019-audio-variants/make-audio.mjs
```

```bash
node prototypes/SPK-019-audio-variants/run.mjs edge
```

```bash
node prototypes/SPK-019-audio-variants/run-click.mjs edge
```

```bash
node prototypes/SPK-019-audio-variants/run-imitated.mjs
```

`run-imitated.mjs` imitates Safari's decoding, and must fail with `--assume`. `run-click.mjs` clicks **Start** once and imitates Safari's rule for starting sound. For `run.mjs`, use `firefox` for the other browser. `--keep-delay` leaves the decoder delay in, to prove that the checks notice it. For the MacBook, `shared/pack.mjs` packs the page with
its server.

## Results

### Edge and Firefox

Both gave the same answers.

| File | Pieces against the whole file | Worst pulse, decoded in pieces | Worst pulse, `decodeAudioData` alone |
| --- | --- | --- | --- |
| Vorbis and Opus, stereo and mono (4 files) | Identical, same length | 0.001 ms | 0.001 ms |
| MP3 with a tag, constant and variable bit rate (2) | Identical, same length | 0 ms | 0 ms |
| MP3 from LAME without a tag, 44.1, 48, and 22.05 kHz (3) | Not comparable | 0 ms | **25, 23, and 50 ms late** |
| MP3 from Shine without a tag (1) | Not comparable | **1.09 ms early** | 24 ms late |
| WAV with 16, 24, and 32 bits (4) | Within 0.00002 | 0 ms | 0 ms |

| Song, in the recorded output | In pieces | Fallback |
| --- | --- | --- |
| One sample rate (4 stems) | Worst pulse 0.001 ms | 0.001 ms |
| Mixed rates, output at 44.1 kHz (5 stems) | 0.001 ms | 0.005 ms, after the correction below |
| Mixed rates, output at 48 kHz (5 stems) | 0.001 ms | 0.009 ms, after the correction below |
| With the Shine file (2 stems) | **1.09 ms** | **1.09 ms** |

No sample was missing and no piece was late. With the delay left in, every song in pieces failed, as it should.

What went wrong first:

- **The fallback played MP3 files without a tag 23 to 50 ms late.** Browsers cut the delay only if the tag states it. The fallback now cuts the usual 1,105 samples
  itself for such files. The table shows the result after this correction.
- **The first version cut Vorbis and Opus files at the wrong places.** It treated the position stated by any Ogg page as the end of the file. That was a mistake in the
  spike.
- **Firefox starts Vorbis with an empty block,** and throws an error if it is copied. On the page the error stayed invisible, because it happens inside the decoder's callback.
  Production code must skip empty blocks and catch errors there.

**The Shine file** shows the limit of guessing: this encoder adds 48 samples less than LAME. The file does not say so. Its sound also ends 2,041 samples (46 ms) early.

### Safari

**The first run gave no result.** The page stopped at the second song, silent, because it made a new audio output for each song. WebKit starts one only shortly after a click,
and otherwise leaves `resume()` pending without an error
([WebKit 30370f3](https://github.com/WebKit/WebKit/blob/30370f3abfe9faf2952414650fc10b2dea1c7795/Source/WebCore/Modules/webaudio/AudioContext.cpp), lines 98 to 106 and 337 to 340).
**Verified in Safari** in the second run: an output made long after the click stayed suspended. The page now starts its outputs during the click.

**The second run finished, and every song failed.** All differences are whole numbers of samples and the same in every file of a kind:

| File | In pieces | `decodeAudioData` alone |
| --- | --- | --- |
| Opus (2), WAV (4) | Correct, and identical | Correct |
| Vorbis (2) | Correct within 0.001 ms | **128 samples early** (2.9 and 2.7 ms). The stereo file is also 104 samples short |
| MP3 with a tag (2) | **529 samples early** (12 ms) | Correct |
| MP3 from LAME without a tag (3) | **529 samples early** (11 to 24 ms) | 576 samples late, where other browsers are 1,105 late |
| MP3 from Shine | 577 samples early | 528 samples late |

Safari already cuts the 529 samples that the MP3 decoder adds, and the spike cut them again. No sample was missing, no piece was late, and no file failed to decode.

**Correction:** the page no longer assumes these delays. It decodes two known sounds first and measures them. Edge and Firefox measure 529, 1,105, and 0, which are the values
assumed before, and their results stayed the same. In Edge with Safari's decoding imitated, which reproduced the MacBook's result for all 14 files:

| Delays | Songs in pieces | Songs in the fallback |
| --- | --- | --- |
| Assumed, as in the MacBook's run | 4 of 4 fail | 4 of 4 fail |
| Measured | 3 of 4 pass, within 0.001 ms | 3 of 4 pass, within 0.012 ms |

The one that still fails holds the Shine file, as in the other browsers.

**The third run confirms the correction in Safari itself.** It measured 0, 576, and -128 samples. Every file in pieces is within 0.001 ms, except the Shine file with 1.09 ms.
Three of four songs pass in pieces and in the fallback, within 0.008 ms, and the fourth is the one with the Shine file.

### Possible crackling at 48 kHz in Safari

In the third run the owner heard clean sound most of the time, but perhaps some crackling at 48 kHz, and could not tell whether it belonged to the test sound. **The test sound was the cause.** What was known at first:

- That song plays five clicks 20 ms apart, which may sound like a crackle. The mixed song at 44.1 kHz has a very similar group.
- The report cannot exclude a fault. It checks the positions of the clicks, not the sound between them, and nothing after the player's output.

**The first listening check was badly made.** It played a hum that the page called perfectly smooth, and the owner heard crackling in all four versions of it, also in the one
that the browser played without our player. The two sounds with clicks were clean. But the hum is not smooth: it adds the five tones of the songs, which are 40 Hz apart, so
their sum peaks 40 times a second, between 0.096 and 0.020. The songs contain the same hum. What this does show:

- **Our player is not the cause.** What it played was identical to the ideal hum, sample for sample, and the same crackling was heard without it.
- **The test sound was the likely cause,** but a fault of Safari or of the speakers was not excluded.

**The second listening check settled it.** `listen.html` now plays a single pure tone, with and without our player, and the old hum once for comparison. The level of the tone is constant, checked by calculation. In Edge
and Firefox it leaves the player without any difference from the ideal sound, at both rates, and samples removed on purpose show up. **The owner heard every
pure tone as smooth in Safari,** at both rates, with and without our player, and with a second output open. Only the old hum rattled. The order was random and not shown.

## Limitations

- Two MP3 encoders only. Others may add a different delay, which a file without a tag cannot tell.
- The recording is taken inside the audio graph. It does not show what the speakers play.
- Six seconds of each song were played, on a computer with little else to do.
- The 128 samples of Vorbis in Safari's `decodeAudioData` were seen in two files from one encoder with the same block sizes. Other files may differ.
- The known sounds are also two of the test files, so those two do not test the measurement independently. The other twelve do.

## Conclusion

**Playback in pieces works in Edge, Firefox, and Safari, once each browser's delays are measured.** The hypothesis, as written, does not hold in every part:

- **Part 1 is refuted as written,** for two different reasons. MP3 in pieces started 529 samples early, which was a real error of our player and is corrected. Vorbis differs
  because Safari's decoding of the *whole* file is off, while the pieces are right. The hypothesis took the whole file as the truth, and that does not hold for Vorbis in Safari.
- **Part 2 is refuted by one file** in all three browsers, and by 0.09 ms: the MP3 without a tag from a second encoder. In Safari it was refuted by all MP3 files before the
  correction. Everything else is within 0.01 ms.
- **Part 3 is confirmed only with corrections** that the first version of the fallback lacked, and fails for the same Shine file.

For the game:

- Measure the decoder delays in each browser with a small known sound of our own.
- Create and start the audio output directly in the click or key press, before loading anything, and never wait for `resume()` without a time limit.
- An MP3 without a tag can be off by the difference between its encoder and LAME. Two encoders do not show how large that can be.

## Follow-up work

- **[ADR-0010](../../docs/decisions/0010-audio-playback.md)** names the measured delays and the MP3 files without a tag as conditions. It was accepted on 2026-12-28, after [SPK-018](../SPK-018-minimum-pc/README.md).
- **[SPEC-001](../../docs/specifications/features/SPEC-001-feasibility-application.md)** took over the measured delays (F-12) and the start of the sound in the click (F-9). Its runs in Safari on 2026-12-27 are recorded there. They measured the same 128 samples for Vorbis, once the known sound had several Ogg pages.
- **Open:** how far MP3 files from other encoders than LAME and Shine are off. SPEC-001 records one more such case, a file whose tag names no encoder.
- **The code** is disposable. [SPEC-001](../../docs/specifications/features/SPEC-001-feasibility-application.md#where-the-code-lives) lists the files that were rewritten for the feasibility application. The rest leaves `main` with the [cleanup](../../docs/development/roadmap.md#cleanup-before-production-code).
