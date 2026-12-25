# Test fixtures

## Rules

- **Synthetic only.** Fixtures are created for this project. Never commit, trim, or transform
  a commercial or community-made song, chart, or audio file.
- **Obviously artificial.** Use names such as `Synthetic Tempo Change 01` and the artist
  `Test Fixture`. Do not imitate real titles, artists, or melodies. Note patterns should be
  mechanical, such as scales or evenly spaced notes.
- **Minimal.** Each fixture demonstrates one behavior or a small, named combination.
- **Explained.** Its purpose and expected interpretation are written down.

## Creating

Prefer generating fixtures with a small, deterministic script. Hand-write text formats when
that is clearer. Generate audio (clicks, tones, silence), which also gives synchronization
tests exact reference points.

Derive expected results from the format's documented meaning, not from our parser's output.
Otherwise the test only proves that the parser agrees with itself.

Cover valid, boundary, and malformed input for each format, plus generated directory trees
for library tests.

## Storing

Fixtures live in [`tests/fixtures/`](../../tests/fixtures/README.md), grouped by format or
domain. Generate large fixtures on demand instead of committing them.

Beside each fixture or group, a short README or header comment records its purpose, how it was
generated, the expected interpretation, and the finding that justifies it.

## Maintaining

- Do not edit a fixture to make a failing test pass. Change it only if it was wrong, and say
  why.
- Reproduce a defect found in real user content as a new minimal synthetic fixture. Do not
  commit the original.
- Remove fixtures that no test uses.
