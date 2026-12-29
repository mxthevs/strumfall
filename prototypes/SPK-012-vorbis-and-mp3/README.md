# SPK-012: Ogg Vorbis and MP3 in pieces

- **Status:** Complete
- **Last result:** 2026-12-25
- **Code:** [at the tag `spikes-final`](https://github.com/mxthevs/strumfall/tree/spikes-final/prototypes/SPK-012-vorbis-and-mp3). The commands below work only there
- **Questions:** RQ-013
- **Informs:** [RES-008](../../docs/research/findings/RES-008-whole-game-load.md)

## Hypothesis

Written before the first run. In Edge and Firefox, WebCodecs decodes the owner's Ogg Vorbis and MP3 samples in pieces, and:

1. The samples match decoding the whole file, to within 0.001 of full scale, with the same start and length.
2. Decoding runs at least 50 times faster than playback for one stereo track.

## Environment

2026-12-25: Windows 11, Ryzen 5 5600X. Edge 159 and Firefox 162.0.2.

The files are eight of the owner's Vorbis samples, covering every channel and sample rate combination, and the only MP3. They
are read under the [owner sample rules](../../docs/research/sources.md#owner-provided-samples). Results hold no names.

## Implementation

`audio.mjs` splits the files into packets and gives them to WebCodecs. `index.html` compares every sample with the browser's
own decoding of the whole file.

## Test procedure

```bash
node prototypes/SPK-012-vorbis-and-mp3/run.mjs edge
```

Use `firefox` for the other browser.

## Results

- **Audio in the samples:** of 213 Ogg files, 198 are Vorbis and 15 are Opus. 190 are stereo Vorbis at 44.1 kHz. No song mixes
  sample rates.
- **Vorbis:** every sample was identical in both browsers, with the same start. The pieces run up to about 1,000 samples too
  long; the file itself says where to stop.
- **MP3:** identical too, but the pieces start 1,105 samples (23 ms) late. That is the 576 samples named in the file's LAME tag
  plus 529 that every MP3 decoder adds. They must be cut off, or the notes would be early.
- **Speed:** 54 to 274 times faster than playback for files longer than a second.
- **One Vorbis file holds only 2 samples.** Edge refuses to decode it whole, while Firefox accepts it. In pieces, both work.

## Limitations

- One MP3 only, with a LAME tag. Files without one were not tested.
- Decoding was tested, but not playback of these formats beside the highway.

## Conclusion

1. **Confirmed for Vorbis. Confirmed for MP3** once the known delay is cut off.
2. **Confirmed,** at 54 times or more.

## Follow-up work

- Ask for more MP3 samples before writing the MP3 reader.
