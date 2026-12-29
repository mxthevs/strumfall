# RES-008: Files, audio, graphics, and input together

- **Status:** Complete
- **Questions:** RQ-013, RQ-021, RQ-036; partly RQ-015
- **Date:** 2026-12-25
- **Confidence:** High for the typical PC. [SPK-018](../../../prototypes/SPK-018-minimum-pc/README.md) later measured whole songs on the minimum tested PC and the MacBook.

## Summary

**The parts work together.** A page read a real eight-track song from disk, played it in sync with a Three.js
highway drawing its real chart, and checked controllers, at 180 frames per second in both Edge and Firefox.
Decoding audio **in pieces while playing** is the better approach: it used less memory, was ready four to
eight times sooner, and produced the same samples. It also works for
Ogg Vorbis and MP3.

## Research question

Do file access, audio, rendering, and input work together under realistic load? This is the last of the five
high-risk questions for Phase 1, and informs NFR-201 to NFR-205.

## Scope

One multitrack song, inaudible playback, and a simple scene, on the owner's PC. There was no scoring, no menu,
and no connected controller.

## Findings

All from [SPK-008](../../../prototypes/SPK-008-whole-game/README.md), and verified there.

- **Frames:** at most one was missed per run.
- **Sync:** over 190 seconds, 99% of the song clock's readings were within 1 ms of the audio clock in both browsers. The
  largest error was 1.3 ms in Edge and, once, 4.4 ms in Firefox.
- **Silence stops the clock's steady pace in Chromium.** After 30 seconds of complete silence it switches the output
  device off [S1], and the audio clock jumped by about 7 ms in Edge. A very quiet signal prevented it.
- **Audio:** no piece was ever late.
- **Garbage collection is not noticeable** in Edge: 1.5 collections per second, the longest 4 ms, and no missed frame. At
  60 FPS a frame has 16.7 ms. Firefox was judged by its frames only. Reusing audio pieces and note arrays keeps it this way.
- **Memory:** eight stereo tracks take 648 MB when decoded. Decoding in pieces added about
  90 MB in Edge. In Firefox it stayed between 125 and 250 MB over 190 seconds. An earlier rise past 400 MB came from
  a mistake in our own waiting code.
- **Formats:** most of the owner's samples are Vorbis at 44.1 kHz. Vorbis and MP3 decoded in pieces match the browser's own
  decoding exactly in both browsers ([SPK-012](../../../prototypes/SPK-012-vorbis-and-mp3/README.md)). MP3 starts 23 ms
  late in the sample tested, unless a known number of samples is cut off. **That number depends on the browser:** Safari already
  cuts part of it. MP3 files without a LAME tag need the same correction, and one from a second encoder still started 1.09 ms early
  ([SPK-019](../../../prototypes/SPK-019-audio-variants/README.md)).

### Browser windows in the background

A browser window that is behind another one draws at about 87 frames per second on this 180 Hz display, in
both browsers. In front, it draws at 180. Minimized, it stops. The owner suggested the window state as the cause of
the stutter seen in earlier tests, and measurement confirmed it
([SPK-006](../../../prototypes/SPK-006-note-highway/README.md#window-state)).

A player looking at the game normally has it in front. Performance tests must check this.

## Alternatives

| Playback approach | Memory for eight tracks | Ready after | Code |
| --- | --- | --- | --- |
| A. Decode everything first | 700 to 890 MB | 1.1 to 1.8 s | Very little |
| B. Decode in pieces while playing | About 90 MB in Edge; up to 250 MB in Firefox | About 0.25 s | About 150 lines, plus a reader for each audio container |

## Unanswered questions

- Does the minimum tested PC keep up? (RQ-018)
- Do sessions of many songs behave the same? No test was longer than one song. Check in Phase 4.

## Recommendation

- Take option B into Phase 2, and keep option A as a fallback for formats that cannot be read in pieces.
- Accept nearly empty audio files as silence. Edge refuses to decode one that is in the samples.
- Run the audio at the song's own sample rate, so that nothing has to be converted. No sample song mixes rates.
  **Replaced on 2026-12-29:** the rate of the sound device is used ([ADR-0010](../../decisions/0010-audio-playback.md)).
- Play the pieces in an audio worklet with reused memory. It is exact and never fell behind.
- Make the song clock follow sudden jumps of the audio clock at once, and correct small errors slowly.
- Never send complete silence for long while a song is running, for example in a quiet passage.
- Pause or warn when the game loses focus.

## Sources

| ID | Source | Type | Version or commit | Accessed | Used for |
| --- | --- | --- | --- | --- | --- |
| S1 | [Chromium, `renderer_webaudiodevice_impl.cc`](https://chromium.googlesource.com/chromium/src/+/b7e58405c91b6dd58c98eea6dedf4d654906b719/content/renderer/media/renderer_webaudiodevice_impl.cc) | Primary | `b7e5840` | 2026-12-25 | 30 second silence limit |

The other evidence is in the linked spikes.
