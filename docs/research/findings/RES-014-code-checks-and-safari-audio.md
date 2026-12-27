# RES-014: Lint and format tools, and audio decoding in Safari

- **Status:** Complete
- **Questions:** RQ-027; partly RQ-013
- **Date:** 2026-12-26
- **Confidence:** High for what the lint tools catch, reproduced here on small files. High for decoding in Safari 26.2, run
  on the owner's MacBook.

## Summary

**Biome and Oxlint both enforce our file names and folder borders,** and both caught every violation that a linter should catch. The
usual choice, ESLint with typescript-eslint, does not support TypeScript 7 in its normal setup. **Safari decodes Ogg Vorbis, Ogg
Opus, and MP3 in pieces,** but it handles the delay of MP3 files differently from other browsers.

## Research question

Which tool can check style, file names, and the borders of [ADR-0005](../../decisions/0005-component-boundaries.md)? Can Safari decode audio in
pieces, as [RES-008](RES-008-whole-game-load.md) recommends? This informs ADR-0009 and the audio decision.

## Scope

Small test files, on Linux. Editor support, speed on a large project, and the quality of each tool's general rules were not compared.

## Findings

### Trial of the lint tools (Verified)

A temporary project outside the repository held the eleven folders of ADR-0005, four allowed files, and the violations below. Each tool's
configuration was generated from the ADR's table. Versions: Biome 2.6.12, Oxlint 1.99.0 with oxlint-tsgolint 7.1.2000, dependency-cruiser
18.9.1, and TypeScript 7.1.2, on Node.js 26.15.1.

| Violation | Biome | Oxlint | dependency-cruiser |
| --- | --- | --- | --- |
| Forbidden import: normal, from a deeper folder, type only, dynamic, and re-export (5 files) | All caught | All caught | All caught |
| Preact imported outside `ui` | Caught | Caught | Caught |
| Two files that import each other | Caught | Caught | Caught |
| File name not in kebab-case | Caught | Caught | Not its purpose |
| Promise that nobody waits for | Caught, by a rule still in its trial group ("nursery") | Caught, with an extra package | Not its purpose |
| Worker started from another folder's file | **Missed** | **Missed** | **Missed** |
| Allowed file reported by mistake | None | None | None |

- **Workers** are named by an address, not by an import, so no tool sees the border. Review must cover this.
- **Type checking without browser types** caught `document` in a pure folder. It also rejected `TextDecoder`, which ADR-0005 allows. A short
  declaration fixes that, but only the pure configuration may include it, because it clashes with the browser's own types.

### The candidates

| | Biome | Oxlint and Oxfmt | ESLint, typescript-eslint, and Prettier |
| --- | --- | --- | --- |
| License | MIT or Apache-2.0 | MIT | MIT for the first two; Prettier not checked |
| Packages to install | 1 | 2, or 3 with type information | 3 or more |
| Version of the formatter | 2.6.12, with the linter | 0.84.0 | Not checked |
| TypeScript 7 | Does not use the TypeScript package | Its type rules follow TypeScript 7 | **Refuses it** [S1]. Experimental support needs TypeScript 6 beside it [S2] |

### Node.js's own test runner

It ran a TypeScript test without any package, in 0.1 seconds. It refused a `.tsx` file, so it cannot test Preact screens without a
conversion step.

### Playwright's browsers

Its documentation says that it does not work with the installed Firefox or Safari, because it depends on changes to them. Its own Firefox follows
the current stable version, and its WebKit is built from newer sources than Safari [S3].

### Audio decoding in Safari

- `AudioDecoder` exists in Chrome and Edge since 94, Firefox since 130, and Safari since 26 [S4]. All targets have it, because support covers
  the current and previous major versions.
- WebKit's decoder for Apple systems accepts the names `opus`, `vorbis`, `mp3`, `flac`, AAC, and uncompressed audio [S5]. Vorbis and FLAC need
  their header data, which our reader already supplies for Vorbis.
- **Verified in Safari 26.2** ([SPK-019](../../../prototypes/SPK-019-audio-variants/README.md)): all three decode in pieces, at the right position. MP3 comes without the
  decoder's delay of 529 samples, which other browsers leave in. `decodeAudioData` gives Vorbis 128 samples early, in the two files tested.
  A file with a single Ogg page came 704 early ([SPEC-001](../../specifications/features/SPEC-001-feasibility-application.md#runs-on-the-macbook-by-the-owner)).
- **Pure tones sounded smooth** to the owner at 44.1 and 48 kHz, through our player and without it.
- **Sound starts only shortly after a click.** Otherwise `resume()` stays pending without an error [S6].

## Alternatives

See the table of candidates. A script of our own could check imports without a package, but it would have to understand every form of import
that the tools already handle.

## Unanswered questions

None for these questions.

## Recommendation

- **Biome** as the leading candidate: one package and one configuration cover formatting, file names, and borders. Oxlint is an equal
  alternative for linting, but its formatter is below version 1.0.
- Generate the import rules from one table instead of writing them by hand for each folder.
- Decode in pieces in Safari too, with the fallback that RES-008 describes, and measure the decoder delays in each browser.

## Sources

| ID | Source | Type | Version or commit | Accessed | Used for |
| --- | --- | --- | --- | --- | --- |
| S1 | [typescript-eslint, parser](https://github.com/typescript-eslint/typescript-eslint/blob/cbd81b4092dbcc56a0621c4be18df2804034ea1c/packages/parser/src/index.ts) | Primary | `cbd81b4` | 2026-12-26 | TypeScript 7 refused |
| S2 | [typescript-eslint, parser documentation](https://github.com/typescript-eslint/typescript-eslint/blob/main/docs/packages/Parser.mdx) | Primary | Main branch, read through Context7 | 2026-12-26 | Experimental support |
| S3 | [Playwright, Browsers](https://playwright.dev/docs/browsers) | Primary | As served on the access date | 2026-12-26 | Firefox and WebKit builds |
| S4 | [MDN browser-compat-data](https://github.com/mdn/browser-compat-data) | Secondary | 8.1.14 | 2026-12-26 | `AudioDecoder` support |
| S5 | [WebKit, `AudioDecoderCocoa.cpp`](https://github.com/WebKit/WebKit/blob/30370f3abfe9faf2952414650fc10b2dea1c7795/Source/WebCore/platform/audio/cocoa/AudioDecoderCocoa.cpp) | Primary | `30370f3` | 2026-12-26 | Accepted formats |
| S6 | [WebKit, `AudioContext.cpp`](https://github.com/WebKit/WebKit/blob/30370f3abfe9faf2952414650fc10b2dea1c7795/Source/WebCore/Modules/webaudio/AudioContext.cpp) | Primary | `30370f3` | 2026-12-26 | Starting sound |

Versions and licenses come from the npm registry on 2026-12-26.
