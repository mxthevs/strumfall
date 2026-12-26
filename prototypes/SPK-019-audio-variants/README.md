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

## Environment

2026-12-26: Windows 11, Ryzen 5 5600X. Edge 159 and Firefox 162.0.2, headless. Node.js 26.15.1 on WSL2. Files encoded with ffmpeg 8.0.1
from Ubuntu's packages, with its encoders libvorbis, libopus, LAME, and Shine. Safari on the owner's MacBook: one run that did not finish, see Results.

## Implementation

| File | Contents |
| --- | --- |
| `signal.mjs` | The test sound: twelve short pulses per channel at known times over a quiet hum, and the search for them |
| `variants.mjs` | 14 files and the four songs made from them |
| `make-audio.mjs` | Encodes the files into `audio/`, which Git ignores |
| `stems.mjs` | Reads Ogg Vorbis, Ogg Opus, MP3, and WAV in pieces, cuts known delays, and converts the sample rate |
| `decoder.worker.mjs`, `player.worklet.mjs` | Decode in a worker, three seconds ahead, and mix in the audio worklet |
| `safari-rule.mjs`, `run-click.mjs` | Run the page in Edge with Safari's rule for starting sound imitated |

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

The last one clicks **Start** once and imitates Safari's rule for starting sound. For `run.mjs`, use `firefox` for the other browser. `--keep-delay` leaves the decoder delay in, to prove that the checks notice it. For the MacBook, `shared/pack.mjs` packs the page with
its server.

## Results

**Edge and Firefox gave the same answers.** Safari is missing, so part 1 is open.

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

**Safari, first run (2026-12-26): no result.** The owner reports that the files were decoded and the first song played with sound. The page then stopped at the second song,
silent, and saved no report. So nothing is known yet about the decoded sound in Safari.

- **Likely cause:** the page made a new audio output for each song. WebKit starts one only shortly after a click, and otherwise leaves `resume()` pending without an error
  ([WebKit 30370f3](https://github.com/WebKit/WebKit/blob/30370f3abfe9faf2952414650fc10b2dea1c7795/Source/WebCore/Modules/webaudio/AudioContext.cpp), lines 98 to 106 and 337 to 340).
- **Verified in Edge with that rule imitated:** the old page stopped at the same song, and the corrected page finishes. Whether this was the cause in Safari itself is open.
  The page now ends with a check that shows it.
- **The correction:** the outputs start during the click and are used for all songs. Every wait has a time limit, and the report is saved after each song. The results in Edge
  and Firefox stayed the same.
- **For the game:** create and start the audio output directly in the click or key press, before loading anything, and never wait for `resume()` without a time limit.

What went wrong first:

- **The fallback played MP3 files without a tag 23 to 50 ms late.** Browsers cut the delay only if the tag states it. The fallback now cuts the usual 1,105 samples
  itself for such files. The table shows the result after this correction.
- **The first version cut Vorbis and Opus files at the wrong places.** It treated the position stated by any Ogg page as the end of the file. That was a mistake in the
  spike.
- **Firefox starts Vorbis with an empty block,** and throws an error if it is copied. On the page the error stayed invisible, because it happens inside the decoder's callback.
  Production code must skip empty blocks and catch errors there.

**The Shine file** shows the limit of guessing: this encoder adds 48 samples less than LAME. The file does not say so. Its sound also ends 2,041 samples (46 ms) early.

## Limitations

- Two MP3 encoders only. Others may add a different delay, which a file without a tag cannot tell.
- The recording is taken inside the audio graph. It does not show what the speakers play.
- Six seconds of each song were played, on a computer with little else to do.

## Conclusion

Open until Safari was tested. So far, in Edge and Firefox:

- **Part 2 is refuted by one file,** and by 0.09 ms: the MP3 without a tag from a second encoder. Everything else is within 0.01 ms.
- **Part 3 is confirmed only with a correction** that the first version of the fallback lacked, and fails for the same Shine file.
