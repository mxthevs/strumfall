# ADR-0001: Write the game in TypeScript

- **Status:** Accepted
- **Date proposed:** 2026-12-26
- **Decided:** 2026-12-26, accepted by the owner
- **Supersedes / superseded by:** None

## Context

Every other tool depends on the language. The code will pass note, timing, and input data between domains that must stay
separate, and people and agents will both change it.

## Decision drivers

- NFR-601 and NFR-605: format parsing and game rules stay isolated and testable without a browser.
- NFR-201, NFR-202: steady frame times.
- NFR-603: automated tests.
- Privacy: a strict security policy is easier without WebAssembly ([RES-012](../research/findings/RES-012-serving-and-security-headers.md)).

## Considered options

### A. TypeScript, strict

JavaScript with checked types. Mistakes at the borders between domains, such as ticks used as seconds or a missing field, can be
found before the code runs. Costs a separate checking step, and types do not check files that players import: adapters must still
validate them. TypeScript 7.1 checked every option in [SPK-010](../../prototypes/SPK-010-ui-and-build/README.md).

### B. JavaScript with type comments

The same checker reads types from comments, so files run without conversion. Most spikes were written in plain JavaScript and
worked. Types in comments are longer to write, and easy to leave out.

### C. Rust or C++ compiled to WebAssembly for the core

Precise control over memory, and no garbage collection in that part. It adds a second language and toolchain, data copies at the
border with browser APIs, and `'wasm-unsafe-eval'` in the security policy. Nothing measured needs it: plain JavaScript read a chart of
20,000 notes in 14 ms in Edge and 35 ms in Firefox ([SPK-007](../../prototypes/SPK-007-chart-model/README.md)), and the longest garbage
collection pause in Edge was 4 ms, without a missed frame ([RES-008](../research/findings/RES-008-whole-game-load.md)).

## Decision

Write all production code in TypeScript with `strict` enabled. Checking types is its own command and must pass before a merge.
Small repository scripts may stay plain JavaScript.

## Rationale

The main risk in this project is confusion between formats, clocks, and units, which types reduce. B offers the same checks with
more writing. C solves a performance problem that was not found.

## Consequences

- **Positive:** contracts between domains are written down and checked.
- **Negative:** a build step; some lint tools do not support TypeScript 7 yet, which ADR-0009 must consider.
- **Revisit if:** the minimum tested PC shows long pauses that come from our own code and cannot be fixed by reusing memory.

## Supporting evidence

[RES-010](../research/findings/RES-010-application-stack.md), SPK-007, SPK-010, and RES-008. Their timings come from the typical PC.

**On the minimum tested PC,** scripts of the whole game took 1.2 to 2 ms per frame and at most 11 ms, and no frame was late in four songs of five minutes
([SPK-018](../../prototypes/SPK-018-minimum-pc/README.md)). Garbage collection was not measured separately.

## References

License: Apache-2.0. Development tool, not shipped to players. The lint tool is chosen in [ADR-0009](0009-biome.md).
