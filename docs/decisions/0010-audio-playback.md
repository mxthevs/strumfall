# ADR-0010: Decode audio in pieces and play it in an audio worklet

- **Status:** Accepted
- **Date proposed:** 2026-12-26
- **Decided:** 2026-12-28, accepted by the owner after SPK-018. Memory on the minimum tested PC and in long sessions, and whole songs in MP3 there, were untested at that point
- **Supersedes / superseded by:** None

## Context

A song can have eight or more separate audio files that must play exactly together. Decoded audio is large: about 23 MB per stereo minute.

## Decision drivers

- NFR-203: exact start and no drift between stems.
- NFR-205: efficient memory use.
- NFR-201, NFR-202: decoding must not disturb drawing.
- FR-008, FR-108: play every audio format of the accepted songs. The samples hold Ogg Vorbis, Ogg Opus, and MP3.

## Considered options

Measurements are for eight stereo stems on the typical PC ([RES-008](../research/findings/RES-008-whole-game-load.md)).

### A. Decode in pieces while playing (WebCodecs and an audio worklet)

About 90 MB added in Edge and up to 250 MB in Firefox, ready in about 0.25 seconds, with samples identical to full decoding. We must read each
container ourselves, and a piece must never arrive late.

### B. Decode everything before playing

Very little code, and nothing can be late. 700 to 890 MB, and 1.1 to 1.8 seconds of waiting.

### C. Media elements

The browser does everything with little memory. Exact start and sync between stems are not guaranteed. Not measured.

### D. Our own decoder in WebAssembly

The same behavior in every browser. It adds a third-party decoder (G3, G4) and loosens the security policy. All target browsers have
`AudioDecoder` ([RES-014](../research/findings/RES-014-code-checks-and-safari-audio.md)), so it is needed only if Safari disappoints.

## Decision

Use option A, and option B for any file that cannot be read in pieces:

- **Decoding runs in a worker** that stays a few seconds ahead and sends pieces to the worklet. Memory is reused.
- **Stems stay separate** until the worklet mixes them, so each can have its own volume. Which effects use this, such as silencing the guitar after a
  miss, is decided in the gameplay specification.
- **A late piece is skipped, not delayed.** The gap is silent, and playback continues at the right place, so the song never shifts against the notes.
- **The audio runs at the sample rate of the sound device.** Stems with another rate are converted. Until 2026-12-29 it ran at the song's own rate. The owner approved this change on that day, because Chrome's clock was uneven on the
  minimum tested PC when the browser converted ([SPEC-001](../specifications/features/SPEC-001-feasibility-application.md#the-song-clock-in-chrome-on-the-minimum-tested-pc)).
- **Known decoder delays are cut off,** such as the 23 ms at the start of the MP3 sample.
- **An empty or damaged stem counts as silence** and is reported. The song fails only if no stem can be played.
- **The output is never completely silent** while a song runs, because Chromium then switches the device off after 30 seconds and its clock jumps.

## Rationale

Memory decides it: B needs three to eight times as much for the same sound. B stays as the fallback because it is simple and exact.

## Consequences

- **Positive:** songs start quickly, and many stems are affordable.
- **Negative:** we own readers for Ogg and MP3, and two playback paths must be tested.
- **Revisit if:** the minimum tested PC cannot keep up, or Safari cannot decode in pieces.

## Supporting evidence

[RES-005](../research/findings/RES-005-audio-and-input-timing.md), RES-008, RES-014,
[SPK-012](../../prototypes/SPK-012-vorbis-and-mp3/README.md), and [SPK-019](../../prototypes/SPK-019-audio-variants/README.md).

SPK-019 found that option A also works in Safari, and with WAV, mono, and mixed sample rates. Two conditions came out of it:

- **Decoder delays differ between browsers,** so they must be measured, not assumed. Safari already cuts 529 samples from MP3 files that others leave in.
- **MP3 files without a tag can be slightly off.** One from a second encoder started 1.09 ms early, just above the limit of 1 ms.

[SPK-018](../../prototypes/SPK-018-minimum-pc/README.md) played eight stereo stems for five minutes, decoded in a worker, together with the highway and simulated input:

- **The minimum tested PC keeps up:** no late piece and no missing sample with Vorbis and Opus, in Chrome and Firefox, at 60 FPS. The same holds on the typical PC and the MacBook.
- **A finished player must be closed completely,** including its message port. Otherwise memory grows with every song.

**Unverified:**

- Memory in a long session of the real game. It will be measured on the typical PC or the MacBook, and not on the minimum tested PC, by the owner's decision of 2026-12-28. On the typical PC, eight songs in a row grew by 48 MB in Edge and 68 MB in Firefox after the fix, and it is not known whether that ends (RQ-031).
- MP3 on the minimum tested PC. It was decoded there only as a test of ten seconds.

## References

[ADR-0011](0011-song-clock.md) uses this playback as the source of time.
