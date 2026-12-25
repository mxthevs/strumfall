# SPK-008: Files, audio, graphics, and input together

- **Status:** Complete for the typical PC
- **Questions:** RQ-036; partly RQ-013, RQ-015, RQ-021
- **Informs:** [RES-008](../../docs/research/findings/RES-008-whole-game-load.md)

## Hypothesis

Written before the first run. On the owner's PC, in Edge and Firefox windows that have focus, a page plays a
real multitrack `.sng` song from a local file while drawing its chart with Three.js and checking controllers:

1. Fewer than 1% of the display's frames are missed.
2. The smoothed song clock stays within 2 ms of the audio clock, including over four minutes.
3. Decoding audio in pieces while playing uses less than half the memory of decoding everything first, never
   runs late, and produces the same samples.

## Environment

2026-12-25: Windows 11, Ryzen 5 5600X, GeForce RTX 5060, 1920x1080 at about 180 Hz. Edge 159 and
Firefox 162.0.2. Three.js 0.188.0. Node.js 26.15.1 on WSL2.

The song is one of the owner's `.sng` samples: eight stereo Ogg Opus tracks, 211 seconds, 1,325 notes on the
chart used. It is read under the [owner sample rules](../../docs/research/sources.md#owner-provided-samples).
Playback is inaudible, and no song details are printed.

## Implementation

- `song.mjs` reads the `.sng` file lazily, splits the Ogg files into packets, and decodes them with WebCodecs
  into one-second pieces. It stays about three seconds ahead.
- `player.worklet.mjs` plays the pieces on the audio thread and hands their memory back to be filled again.
- `clock.mjs` is the song clock. It corrects small errors slowly, and follows a lasting error of 4 ms or more at once.
- `index.html` plays the tracks on exact samples, moves the notes by the smoothed clock, and checks
  controllers every 4 ms.
- Joining earlier work is the purpose of this spike, so it reuses the Three.js scene from SPK-006 and the
  chart reader from SPK-007.

## Test procedure

```bash
node prototypes/SPK-008-whole-game/run.mjs edge worklet
```

Use `firefox` for the other browser, `pieces` for the first version of playback (one audio node per piece), and
`whole` to decode everything first. `verify` compares decoded samples, and `playback` compares what comes out of the
audio graph. `--silent` plays complete silence. `check-clock.mjs` replays readings saved with `--trace`. Runs take the focus, because windows behind others are slowed down. `--background` avoids that when
only the clocks matter.

## Results

8 to 14 seconds per run after a 2 second warm-up, one run each, window in front:

| | Edge, pieces | Edge, whole | Firefox, pieces | Firefox, whole |
| --- | --- | --- | --- | --- |
| Frames per second | 180 | 180 | 179.9 | 180 |
| Missed frames | 0 | 0 | 0.05% (one) | 0 |
| Longest gap between frames | 5.7 ms | 5.7 ms | 11.1 ms | 5.6 ms |
| Script time, median and maximum | 0.2, 0.6 ms | 0.2, 0.6 ms | 0, 4 ms | 0, 3 ms |
| Song clock error, 99th percentile | 0.10 ms | 0.07 ms | 0.75 ms | 0.16 ms |
| Audio pieces that ran late | 0 of 152 | Not applicable | 0 of 136 | Not applicable |
| Ready to play after | 0.25 s | 1.06 s | 0.23 s | 1.78 s |
| Memory added by loading | 67 MB | 702 MB | 202 MB | 891 MB |
| Memory added after playing | 145 MB | 744 MB | 89 MB | 707 MB |

- **Same samples:** the first 20 seconds of one track were identical both ways, in both browsers.

**First version over nearly the whole song**, 190 seconds in pieces, silent, both browsers at once and behind other windows. The clock and
memory are valid; the frame rate is not:

| | Edge | Firefox |
| --- | --- | --- |
| Audio pieces that ran late | 0 of 1,560 | 0 of 1,560 |
| Song clock error: median, 99th percentile, maximum | 0.23, **2.29**, **5.24** ms | 0.22, 0.84, 1.18 ms |
| Audio clock moved against `performance.now()` | 9.6 ms, of which 7 ms in one jump | 1.5 ms |
| Memory added, sampled every 20 seconds | 61 to 68 MB after the start (154 MB) | 184 to **466** MB, rising and falling |

- **Edge's audio clock jumped once by 7 ms.** The smoothed clock needs time to follow such a jump, which causes the
  errors above 2 ms. An earlier run also moved by 9 ms in total.
- **Firefox's memory rose and fell,** and ended the run at 519 MB added.
- An earlier 190 second run used a less precise clock measure, which was replaced. The short runs in the first
  table used it too.

### After the changes

The same 190 seconds with the worklet, reused pieces, the new clock, and output that is inaudible but not zero:

| | Edge | Firefox |
| --- | --- | --- |
| Late pieces, missing samples | 0, 0 | 0, 0 |
| Song clock error: median, 99th percentile, maximum | 0.23, 0.81, 1.28 ms | 0.23, 0.99, 4.43 ms |
| Memory added, sampled every 10 seconds | 80 to 101 MB from the first minute on | 153 to 408 MB, **still rising** |
| In front, 12 seconds: frames per second, missed | 180, none | 179.8, 0.09% |

- **The 7 ms jump came from the test's silence.** Chromium switches the output device off after 30 seconds of silence
  ([source](https://chromium.googlesource.com/chromium/src/+/b7e58405c91b6dd58c98eea6dedf4d654906b719/content/renderer/media/renderer_webaudiodevice_impl.cc)).
  All three silent Edge runs longer than 30 seconds that recorded each second jumped about 7 ms at that point. None of the
  three with a very quiet signal did.
- **The new clock follows jumps sooner.** Replaying one real jump, it was back within 2 ms after 0.23 s, against 1.05 s
  for the old correction. For jumps of 7 and 30 ms added to three recordings, it took 0.11 to 0.21 s.
- **A first threshold of 2.5 ms was too low.** It reacted to normal noise 8 to 17 times in 45 seconds.
- **The new clock still reacted once per Firefox run,** without a real jump of that size. The 4.43 ms maximum occurred
  once and was not explained.
- **Reusing pieces did not keep Firefox flat.** With everything decoded first, its memory stayed at about 730 MB from the
  first minute on, so the growth comes from decoding in pieces, not from the page or the scene. Which part is unknown.
- **Playback is exact:** over 8 seconds of an audible track, the output of both versions matched the fully decoded
  samples in both browsers, including reused pieces.

Other results:

- Both browsers report that WebCodecs can decode Opus, Vorbis, and MP3. Only Opus was decoded this way.
- Controller checks ran every 4 ms, with a 99th percentile of 5 to 5.6 ms. One gap of 139 to 159 ms per run was
  recorded; the figures include the start, when the scene is built.

Problems along the way:

- The first runs hung, because browsers start audio only after a click. The runner now marks its call as one.
- Runs were rejected until the browser window could be brought to the front reliably.

## Limitations

- **Only the typical PC was measured.** The minimum tested PC may behave differently.
- The scene is still simple, and no controller was connected.
- Nothing measured what a player hears or sees.
- One full-length run per browser and version, with both browsers running at once.
- Whether Firefox's memory levels off after 190 seconds is unknown.

## Conclusion

1. **Confirmed:** at most 0.05% of frames were missed.
2. **Refuted by single readings, met in general:** 99% of readings were within 1 ms after the changes, but one in
   Firefox was 4.43 ms off. The longest run was 190 seconds, not the planned four minutes.
3. **Confirmed for this song.** Edge added about an eighth of the memory of decoding everything. Firefox peaked at 408 MB,
   just under half of its 891 MB, and was still rising. No piece was late and the samples matched.

## Follow-up work

- Repeat on the minimum tested PC.
- Find what grows in Firefox. Decoding in a worker is one thing to try.
- Try pieces with Ogg Vorbis and MP3, which most of the samples use.
