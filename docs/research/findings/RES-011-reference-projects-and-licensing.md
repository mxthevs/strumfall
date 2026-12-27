# RES-011: Reference projects, licensing, and the name

- **Status:** Complete
- **Questions:** RQ-028, RQ-029, RQ-030
- **Date:** 2026-12-25
- **Confidence:** High for the license files read. Medium for how licenses combine, and for the name
  Strumfall: only the UK search also showed similar names.

This is engineering research, not legal advice.

## Summary

**We do not need code from any of these projects,** so our license can be chosen freely. They remain valuable for checking our
behavior. **The working title is Strumfall,** chosen by the owner on 2026-12-25.

## Research question

What may be reused from the reference projects, what does each offer, and what does that mean for our license and name? This
informs NFR-604 and gate G9.

## Scope

License files and headers at the commits below. The authorship of single assets was not traced.

## Findings

### Licenses

| Project | License | Read at | Remarks |
| --- | --- | --- | --- |
| YARG | LGPL-3.0; its README adds "or later" | `f5bfbe6` | Uses BASS (proprietary, free for non-commercial use), Discord's SDK (listed as having no license), and two crowd sounds for non-commercial use only [S1] |
| YARG.Core | LGPL-3.0 | `6450892` | Contains Moonscraper code under BSD-3-Clause [S2] |
| FoFiX | GPL-2.0 or later [S3] | `f7e4e40` | 57 of 79 Python files carry the notice; many of the others are empty or tests. Liberation fonts have extra terms, and one theme's font comes from a free font site with no stated license |
| Frets on Fire | GPL-2.0 or later | `83bc070` | 66 of 83 Python files carry the notice. The bundled MIDI library has none, and one file is under the Python license |
| Moonscraper | BSD-3-Clause | `afe8895` | Source code only, not other assets |
| GuitarGame_ChartFormats | CC0-1.0 | `3d36405` | Documentation |
| SngFileFormat | MIT | `6683799` | Format description and tool |
| scan-chart | MIT in the npm package 8.0.3 | `d40f671` | The repository has no license file |
| Clone Hero | Closed terms [S4] | EULA of 2021-02-04 | Forbids modifying, redistributing, and reverse engineering any part |

### What this means

- **Translating counts as copying.** The GPL's own text includes translation into another language in its meaning of
  modification [S3]. Rewriting FoFiX code in TypeScript would therefore bring the GPL with it.
- **Clone Hero** can only be a reference through playing it and through community documentation. Do not take its program apart.
- **Assets:** none should be reused. Their terms are mixed, and some forbid commercial use.
- Reading code to learn behavior, as in [RES-003](RES-003-chart-formats.md) and [RES-007](RES-007-chart-model.md), copies nothing.

### What each project offers us

| Project | Useful for |
| --- | --- |
| YARG.Core | Its parser is our best automatic comparison, and already in use. Its engine shows hit rules and scoring |
| GuitarGame_ChartFormats | First stop for format questions |
| FoFiX and Frets on Fire | Older song conventions and timing windows |
| SngFileFormat | The `.sng` layout |
| scan-chart | TypeScript reader for both chart formats. A second opinion in tests, not needed in the game |

### Choosing a license

| Option | Allows | Prevents |
| --- | --- | --- |
| MIT or Apache-2.0 | Anyone may reuse the game, including in closed products | Copying from FoFiX, Frets on Fire, or YARG |
| GPL-3.0 or later | Copies and changed versions must stay open; copying from FoFiX and YARG becomes possible (**assumption**, see below) | Use of our code in closed products |
| No license | Keeps every option open | Others may not reuse it; outside contributions stay closed |

All stack candidates are MIT or Apache-2.0. The Apache Software Foundation says that Apache-2.0 code can go into GPL-3.0
projects, but not into GPL-2.0 ones [S5]. GNU's own guidance could not be reached on 2026-12-25, so how the GPL applies to a
game delivered by a web page was not checked.

### The name

**Candidates,** checked on 2026-12-25 on Steam, Apple's app store, npm, GitHub, `.com` registration, and a web search. The
owner then searched the trademark registers for Strumfall only.

| Name | Found | View |
| --- | --- | --- |
| **Strumfall** | Nothing. `.com` appeared unregistered | Best: says guitar and falling notes, easy to write |
| Stringfall | Two small GitHub projects, one of them a card game. `.com` appeared unregistered | Good second |
| Riffway | No product. `.com` is for sale | Possible; says less about the game |
| Riffrunner | Small GitHub projects. `.com` is for sale | Possible; more generic |
| Strumlane | An app with this name on Apple's store | Avoid |
| Fretstorm | A guitar teaching site | Avoid |
| Chordfall | A music game on Google Play and Steam | Avoid |

**Decision (2026-12-25, by the owner): Strumfall.** The owner searched for the exact word in two registers and found no
results, live or dead: USPTO for the US [S6] and EUIPO for the EU [S7].

**UK register (2026-12-27).** The owner searched for Strumfall there too [S8]. No mark is identical. The search returned six similar
ones, four of them registered:

| Mark | Status | Classes |
| --- | --- | --- |
| STORMFALL AGE OF WAR | Registered | 41 |
| STORMFALL: RISE OF BALUR | Registered | 9 |
| Stormfall: Saga of Survival | Registered | 9, 41 |
| STREAMFUL | Registered; a second entry is dead | 9, 35, 38 |
| Streamfill | Dead | 35 |

**The closest is Stormfall,** a series of games that differs by two letters. Whether that is too close is a legal question, which this
research does not answer. The owner saw the result and kept the name.

This screening has limits. The US and EU searches do not find similar names, which can also conflict; one to know is SOUNDFALL,
used for a music game. An empty search does not mean that a name can be registered.

## Alternatives

See the license table, and the table of names.

## Unanswered questions

- Do similar names, such as Stormfall and Soundfall, stand in the way of Strumfall? Check again before publishing the game. (RQ-030)
- What does the GPL ask of a game delivered by a web page? Answered on 2026-12-26 from GNU's FAQ, in
  [ADR-0016](../../decisions/0016-project-license.md): its source must be offered to the visitors.

## Recommendation

- **Keep writing our own code** and reuse nothing from these projects.
- **Decide the license in Phase 2,** by what the owner wants others to be able to do. No technical reason forces the GPL.
- **Before publishing the game,** search for similar names in the US and EU registers. Consider professional advice if the game will earn
  money or the name will be registered.

## Sources

| ID | Source | Type | Version or commit | Accessed | Used for |
| --- | --- | --- | --- | --- | --- |
| S1 | [YARG README](https://github.com/YARC-Official/YARG/blob/f5bfbe6996b4af35722d4204a93c6cc5c8f52a45/README.md) | Primary | `f5bfbe6` | 2026-12-25 | Bundled works |
| S2 | [YARG.Core, Moonscraper license](https://github.com/YARC-Official/YARG.Core/blob/64508923934d9b64c23595437408dcd9464e304c/YARG.Core/MoonscraperChartParser/LICENSE) | Primary | `6450892` | 2026-12-25 | Embedded code |
| S3 | [FoFiX, COPYING](https://github.com/fofix/fofix/blob/f7e4e403b3324dab45983371d47656c01b6495ce/COPYING) and [license notes](https://github.com/fofix/fofix/blob/f7e4e403b3324dab45983371d47656c01b6495ce/doc/source/misc/licenses.rst) | Primary | `f7e4e40` | 2026-12-25 | GPL text, fonts |
| S4 | [Clone Hero EULA](https://clonehero.net/eula) | Primary | Updated 2021-02-04 | 2026-12-25 | Restrictions |
| S5 | [Apache License and GPL compatibility](https://www.apache.org/licenses/GPL-compatibility.html) | Primary for Apache | Current page | 2026-12-25 | Combining licenses |
| S6 | [USPTO trademark search](https://tmsearch.uspto.gov/search/search-results) | Primary | Search run by the owner | 2026-12-25 | Strumfall, US |
| S7 | [EUIPO eSearch plus](https://euipo.europa.eu/eSearch/#basic/1+1+1+1/100+100+100+100/strumfall) | Primary | Search run by the owner | 2026-12-25 | Strumfall, EU |
| S8 | [UK trade mark search](https://trademarks.ipo.gov.uk) | Primary | Search run by the owner | 2026-12-27 | Strumfall, UK |
