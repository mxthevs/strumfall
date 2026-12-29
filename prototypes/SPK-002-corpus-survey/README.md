# SPK-002: Survey the owner's sample songs

- **Status:** Complete
- **Last result:** 2026-12-25
- **Code:** [at the tag `spikes-final`](https://github.com/mxthevs/strumfall/tree/spikes-final/prototypes/SPK-002-corpus-survey). The commands below work only there
- **Questions:** RQ-001, RQ-002, RQ-006, RQ-008, RQ-013
- **Informs:** [RES-003](../../docs/research/findings/RES-003-chart-formats.md)

## Hypothesis

This is a survey, so it had no hypothesis. The aim was to learn which documented format features occur
in real files, and which files break the documented rules.

## Environment

2026-12-25: Ubuntu 26.04 on WSL2, Node.js 26.15.1. 138 songs supplied by the owner, 1.7 GB, kept in the
Git-ignored `local-content/`. The songs were only read. Unlike other spikes, this one needs real
content, under the [owner sample rules](../../docs/research/sources.md#owner-provided-samples).

## Implementation

`survey.mjs` reads charts, MIDI files, `song.ini`, `.sng` containers, and the first bytes of audio files.
It prints totals only, never titles, artists, lyrics, or paths. It uses only Node.js built-in modules.

## Test procedure

```bash
node prototypes/SPK-002-corpus-survey/survey.mjs
```

It takes about 2 seconds.

## Results

| | Community | Frets on Fire, FoFiX | Guitar Hero 1 | `.sng` |
| --- | --- | --- | --- | --- |
| Songs | 53 | 22 | 58 | 5 |
| `.chart` / MIDI | 47 / 6 | 0 / 22 | 0 / 58 | 2 / 3 |
| Ticks per beat | 192, 320, 480 | 96, 100, 192, 480, 960 | 480 | 192, 480 |
| Audio | Vorbis, Opus, MP3 | Vorbis | Vorbis | Opus |
| `song.ini` not in UTF-8 | 0 | 8 | 0 | Not applicable |
| Songs with `hopo_frequency` | 0 | 0 | 49 | 0 |
| Songs with a nonzero `delay` | 0 | 3 | 0 | Not checked |

- All MIDI files are format 1, with tempo and time signatures in the first track.
- No `.chart` line failed to parse, and no track was out of order.
- One Frets on Fire file has 85 notes that start again before the previous one ends.
- `ENHANCED_OPENS` appears in 5 community tracks and 2 `.sng` tracks.
- The share of each `.sng` file needed for metadata, index, and chart is 0.07%, 0.5%, 1.4%, 4.8%, and
  12.9%.

`duplicates.mjs` compares the 136 song folders that have a `song.ini`:

| Compared by | Groups | Songs |
| --- | --- | --- |
| Identical chart file | 0 | 0 |
| Artist and title, exact or ignoring case, accents, and punctuation | 5 | 14 |
| Also ignoring brackets and a leading "The" | 6 | 17 |

## Limitations

- The samples show what exists, not how common it is. They come from few sources.
- Reading a file does not show that we interpret it as the original game does.
- Drums, vocals, and pro instruments were only counted.

## Conclusion

The documented structure of all three formats matches the samples. The exceptions that an importer must
expect are listed in RES-003.

## Follow-up work

- Turn the irregular cases into synthetic fixtures when the adapters are built.
- Keep the code to survey further samples.
