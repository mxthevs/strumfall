# Glossary

Use these terms in code and documentation. Definitions describe how this project uses each
term. Exact behavior in each source game is a research topic, not settled here.

## Content

| Term | Meaning |
| --- | --- |
| **Song** | A musical work in the library, with its metadata, audio, and one or more charts |
| **Chart** | Playable data for a song: timing information plus notes for one or more instruments and difficulties |
| **Track** | The notes for one instrument at one difficulty within a chart |
| **Song folder** | A directory holding one song's files; its layout varies by format |
| **Stem** | An audio file with only part of the mix, such as guitar or drums |
| **Duplicate** | A song whose chart file is identical to another one in the library. If its audio and settings are the same too, it is a **copy** |
| **Library** | All content the user has imported, and the index built from it |
| **Setlist** | The browsable list of playable songs presented from the library |
| **List section** | Neighboring songs of the setlist with something in common, such as the first letter of the title. Not a section of a song |
| **Chart format** | A file format and its conventions for representing a chart |
| **Format adapter** | The component that converts one chart format into the domain model |
| **Domain model** | The format-independent representation used by the rest of the game |

## Musical structure

| Term | Meaning |
| --- | --- |
| **Instrument** | The part being played, such as lead guitar, bass, or drums |
| **Difficulty** | A level of challenge for an instrument, conventionally Easy, Medium, Hard, or Expert |
| **Tick** | The smallest unit of musical position in a chart |
| **Resolution** | Ticks per quarter note |
| **BPM** | Beats per minute; tempo may change during a song |
| **Tempo map** | The tempo changes used to convert ticks into time |
| **Time signature** | The grouping of beats into measures |
| **Section** | A named span of a song, such as a verse or chorus |
| **Solo** | A span of a track that the chart marks for its own count of notes hit |
| **Offset** | A shift between the chart's time origin and the audio's |

## Gameplay

| Term | Meaning |
| --- | --- |
| **Note** | A single playable event, at a position on a lane |
| **Lane** | One of the parallel columns on the highway; for guitar, one per fret |
| **Trill lane, tremolo lane** | A span in which fast changes between two notes, or fast strumming of one, are easier to play. Not a lane of the highway |
| **Big ending** | A span at the end of a song in which the player plays freely. A *coda* event announces it |
| **Fret** | A button, or the key standing in for it, that selects a lane |
| **Chord** | Two or more notes played together |
| **Open note** | A guitar note played with no fret held |
| **Sustain** | A note held for a duration after it is hit |
| **Strum** | The action that plays the fretted notes |
| **HOPO** | Hammer-on or pull-off: a note that can be hit without strumming under certain conditions |
| **Tap note** | A note that can be hit without strumming, under looser conditions than a HOPO |
| **Star power** | A bonus earned by completing marked phrases and activated by the player; "overdrive" in Rock Band |
| **Wrong strum** | A strum that hits no note. It ends the combo |
| **Attempt** | One playing of a song, from Play until the song is over or ended, with its pauses |
| **Combo** | The number of consecutive notes hit |
| **Multiplier** | The factor that a combo or star power applies to the score |
| **Rock meter** | The gauge of how well the player is doing; it falls with misses and rises with hits |
| **HUD** | Everything shown over the highway during play, such as score, multiplier, and rock meter |
| **Timing window** | The range around a note's exact time within which input counts as a hit |
| **Highway** | The perspective surface along which notes approach the player |
| **Assignment** | Which key, button, or axis the player presses for each control of the game |
| **Lefty Flip** | The setting that mirrors the lanes for left-handed players. Each note keeps its fret |
| **Strikeline** | The place on the highway where notes should be hit |

## Timing and performance

| Term | Meaning |
| --- | --- |
| **Song time** | The current position in the song; the reference for gameplay and rendering |
| **Audio latency** | The delay between scheduling a sound and the player hearing it |
| **Input latency** | The delay between a physical input and the game registering it |
| **Display latency** | The delay between drawing a frame and the player seeing it |
| **Calibration** | Measuring and compensating for these latencies |
| **Drift** | Growing divergence between two clocks, such as audio and visuals |
| **Frame time** | The time taken to produce one frame; about 16.7 ms at 60 FPS |
| **Frame budget** | The part of the frame time available to the application's work |

## Process

| Term | Meaning |
| --- | --- |
| **Spike** | A small, disposable prototype that answers one technical question |
| **Finding** | A documented, sourced answer to a research question |
| **Owner** | The human project owner, who holds the approval gates |
