# Source policy

## Preferred sources

In order of preference, for most questions:

1. Specifications and official documentation.
2. The source code of the software in question, at a recorded commit.
3. Reproducible experiments run in this repository.
4. Real example files provided by the owner. They show what exists in practice, but not
   every valid variation.
5. Technical papers.
6. Maintainer statements and issue discussions, when nothing above settles the question.
7. Blog posts, forums, and videos: useful leads, weak evidence.

For compatibility questions, a game's actual behavior outranks documentation about it.

**Primary** sources come from whoever defines or produced the thing described: the
specification, the source code, or our own experiment. Everything else is **secondary**.
Community documentation of a game's format is secondary, even when it is the best available.
AI-generated text is never a source.

## Owner-provided samples

The owner can supply real files for analysis: charts, song folders, setlists, YARG files, and
similar. Ask for them instead of guessing or trusting unverified online sources. Name the
source game, the file type, and the feature to look for.

- Keep samples in `local-content/`, which Git ignores. Never commit them, upload them, or
  paste them into an issue or an external service.
- In a finding, cite a sample by a neutral label, its format, and the program that made it
  if known (for example `Sample A, .chart, exported by ...`). Describe its structure. Do not
  record titles, artists, lyrics, or note content.
- To test what a sample taught us, write a
  [synthetic fixture](../testing/test-fixtures.md).

## Recording a source

Each finding lists its sources with:

- An ID local to the finding (`S1`, `S2`, ...), title, and URL.
- Type: primary or secondary.
- Version or commit, and publication date if known.
- Access date, as `YYYY-MM-DD`.
- What it was used for.

Link to a commit, not a branch, when citing code. Quote sparingly and respect the source's
license. If two sources conflict, record both and explain which one you relied on.

Recheck browser support, versions, and license facts before relying on an old finding.

## Shared register

Sources likely to matter to several findings. Being listed is not an endorsement of
accuracy.

| Source | Type | Use | Accessed |
| --- | --- | --- | --- |
| [YARG](https://github.com/YARC-Official/YARG) and [YARG.Core](https://github.com/YARC-Official/YARG.Core) | Primary for YARG | Behavior reference | 2026-12-25 |
| [FoFiX](https://github.com/fofix/fofix) | Primary for FoFiX | Behavior reference | 2026-12-25 |
| [Frets on Fire](https://github.com/skyostil/fretsonfire) | Primary for Frets on Fire | Behavior reference | 2026-12-25 |
| [GuitarGame_ChartFormats](https://github.com/TheNathannator/GuitarGame_ChartFormats) | Secondary | Community format documentation | 2026-12-25 |
| [Moonscraper Chart Editor](https://github.com/FireFox2000000/Moonscraper-Chart-Editor) | Primary for that editor only | Chart authoring conventions | 2026-12-25 |

On the access date only repository metadata, license files, and the files cited in RQ-004
were examined.
