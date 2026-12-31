# Licensing policy

This is an engineering policy, not legal advice. Nothing here has been legally validated.

## Project license: GPL-3.0-or-later

Decided by the owner on 2026-12-26 in [ADR-0016](../decisions/0016-project-license.md), so that changed versions others distribute stay open. The text is
in [LICENSE](../../LICENSE).

- Everything we ship must be compatible with it. MIT and Apache-2.0 are ([RES-011](../research/findings/RES-011-reference-projects-and-licensing.md)); check any
  other license first.
- The published game must link to its source.

## Default: original implementation

We write our own code. We study other projects to learn *how a format or game behaves*,
record what we learned as a finding with its source, and implement from that description.

Copying includes translating code into another language and reproducing it from memory. It
applies to snippets, shaders, fonts, textures, models, and sounds as much as to modules.

## Reusing third-party code or assets

Complete this review before introducing anything, then ask for approval (gates G4 and G9):

1. **Origin:** the original repository, not a fork or repost.
2. **Version:** the exact commit or release.
3. **License:** read from the files at that version, including per-file notices and
   exceptions for assets.
4. **Obligations:** attribution, source disclosure, copyleft reach, compatibility with the
   project license, and what delivery to a user's browser implies.
5. **Alternative:** what an independent implementation would cost.
6. **Provenance:** the entry to add to [third-party-notices.md](third-party-notices.md).

If the license is missing or unclear, do not use it.

## Dependencies

Before adding one, check its license and its transitive dependencies' licenses. Substantial
ones need approval (gate G3).

`pnpm run verify` refuses packages under any other license than these, which the owner accepted on 2026-12-27 (G9):

| Packages | Accepted licenses |
| --- | --- |
| Shipped to players | MIT, Apache-2.0 |
| Typefaces shipped to players (2026-12-31) | OFL-1.1 |
| Development tools | MIT, Apache-2.0, ISC, BSD-3-Clause, and MPL-2.0 |

[The check](../../scripts/check-licenses.mjs) reads only what packages state about themselves. It does not replace reading the license of a new dependency, and does not show whether a build tool
leaves some of its own code in the build.

## User and test content

Users are responsible for the content they import. The project never distributes it. Test
content must be synthetic ([rules](../testing/test-fixtures.md)).

## Reference projects

Observations from license files and source headers read on 2026-12-25. The fuller review, with bundled works, is
[RES-011](../research/findings/RES-011-reference-projects-and-licensing.md). It recommends reusing nothing from them.

| Project | Commit | Observed license | Note |
| --- | --- | --- | --- |
| [YARG](https://github.com/YARC-Official/YARG/tree/f5bfbe6996b4af35722d4204a93c6cc5c8f52a45) | `f5bfbe6` | LGPL-3.0; its README says "or later" | Its README lists bundled assets and libraries under other terms, some proprietary or non-commercial |
| [YARG.Core](https://github.com/YARC-Official/YARG.Core/tree/64508923934d9b64c23595437408dcd9464e304c) | `6450892` | LGPL-3.0 | |
| [FoFiX](https://github.com/fofix/fofix/tree/f7e4e403b3324dab45983371d47656c01b6495ce) | `f7e4e40` | GPL version 2 text; the one header read (`song.py`) says "or any later version" | Fonts and some other elements are documented separately |
| [Frets on Fire](https://github.com/skyostil/fretsonfire/tree/83bc0709bde4af29ca5313312a7d64fad4e29c62) | `83bc070` | GPL version 2 text; the one header read (`Song.py`) says "or any later version" | Songs may not be distributed or modified; fonts have separate terms |
| [GuitarGame_ChartFormats](https://github.com/TheNathannator/GuitarGame_ChartFormats/tree/3d3640574821e1f7f0ec4be70627893aa88fdff6) | `3d36405` | CC0-1.0 | Community documentation |
| [Moonscraper](https://github.com/FireFox2000000/Moonscraper-Chart-Editor/tree/afe889581fdaa3780881896ba51fb407624b96f8) | `afe8895` | BSD-3-Clause | The license covers source code only, not other assets |

Clone Hero's terms forbid modifying, redistributing, and reverse engineering it. Learn its behavior only by playing it
and from community documentation.

## Names and trademarks

Names such as Guitar Hero, Rock Band, and Clone Hero are used only to describe compatibility.
Do not use their logos, artwork, or branding, or imply endorsement. The project's own name,
Strumfall, had no exact match in the US and EU trademark registers on 2026-12-25, nor in the UK one on 2026-12-27, which lists
similar names of games. That is a first screening, not
legal clearance ([RES-011](../research/findings/RES-011-reference-projects-and-licensing.md#the-name)).
