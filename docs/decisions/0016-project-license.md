# ADR-0016: License the project under GPL-3.0 or later

- **Status:** Accepted
- **Date proposed:** 2026-12-26
- **Decided:** 2026-12-26, accepted by the owner
- **Supersedes / superseded by:** None

This is engineering research, not legal advice, and it has not been legally validated.

## Context

The project has no license, so nobody else may use it. One is needed before publishing the game or accepting contributions
([policy](../licensing/policy.md)). On 2026-12-26 the owner said what they want: **changed versions that others distribute must stay open.**

## Decision drivers

- The owner's wish above.
- Compatibility with what we ship: Preact is under MIT, and Three.js, the rendering candidate, too.
- NFR-604: provenance and licenses are recorded.

## Considered options

### A. GPL-3.0 or later

Anyone may use, change, and even sell the game, but whoever distributes a version must offer its source under the same license. It works for a
web game: GNU's FAQ says that when programs are distributed to visitors of a website, often as JavaScript, their source must be released to those visitors
under the GPL [S1]. "Or later" also allows future GPL versions, whose text nobody knows yet.

### B. AGPL-3.0 or later

Adds the same duty for programs that people only use over a network. This game runs entirely on the player's computer, so A already covers it. B would matter only if
somebody moved parts of the game to a server.

### C. MIT or Apache-2.0

Fewest conditions and most reuse. Closed versions would be allowed, against the owner's wish.

### D. No license for now

Keeps every option open, but nobody may contribute or reuse anything.

## Decision

License all code, documentation, and original artwork in this repository under **GPL-3.0-or-later.**

## Rationale

A does what the owner wants with the fewest extra conditions. The licenses of all accepted tools and libraries allow it: MIT code may be included, and Apache-2.0 code
is compatible with GPL-3.0 ([RES-011](../research/findings/RES-011-reference-projects-and-licensing.md)).

## Consequences

- **Positive:** improvements that others distribute stay available to everyone.
- **What it does not do:** it does not stop others from selling the game, or from changing it privately. It does not protect the name Strumfall.
- **Negative:** companies that want closed products cannot use the code, and dependencies must be compatible with the GPL.
- **The published game must link to its source.** GNU's FAQ allows the source to be on another site, with clear instructions, for as long as the
  game is offered [S1]. So the source must be public by the time the game is.
- **Contributions** are accepted under the same license. The owner keeps the copyright of their own work and could license it differently too, but not work
  that others contributed.
- **Copying from YARG, FoFiX, or Frets on Fire** becomes easier legally, but the policy stays the same: original code by default, with gates G4 and G9.
- **Revisit if:** a needed dependency is not compatible.

## Supporting evidence

RES-011 and S1. No unverified assumption that a spike could test.

## References

[LICENSE](../../LICENSE) holds the official text, downloaded unchanged from gnu.org on 2026-12-26. The copyright notice is in the
[README](../../README.md#license).

| ID | Source | Accessed |
| --- | --- | --- |
| S1 | [GNU, Frequently asked questions about the GNU licenses](https://www.gnu.org/licenses/gpl-faq.html), entries [UnreleasedMods](https://www.gnu.org/licenses/gpl-faq.html#UnreleasedMods) and [SourceAndBinaryOnDifferentSites](https://www.gnu.org/licenses/gpl-faq.html#SourceAndBinaryOnDifferentSites) | 2026-12-26 |
