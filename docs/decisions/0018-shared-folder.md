# ADR-0018: Keep helpers that know nothing about the game in `src/shared`

- **Status:** Accepted
- **Date proposed:** 2026-12-28
- **Decided:** 2026-12-28, accepted by the owner
- **Supersedes / superseded by:** None. It adds one folder to [ADR-0005](0005-component-boundaries.md), which otherwise stays as it is

## Context

ADR-0005 gives every domain a folder and lists which folders each may import. `storage`, `audio`, `chart`, and `settings` may import nothing. Code that several domains need, but that belongs to none, has no
place. The [quality standard](../development/code-quality.md#repeated-code) asks for one home for each piece of knowledge, and has to stop at this case.

The feasibility application, which follows ADR-0005, shows that the case is real (its code as of 2026-12-28, partly uncommitted):

| Repeated | In | Difference |
| --- | --- | --- |
| `wait(ms)` | `app`, `input`, `audio` | None that matters |
| Letting the page work before going on, with a timer of 0 ms | `library`, `rendering` | None that matters |
| The median of a list | `settings`, `app`, `rendering` | **For an even number of values,** `settings` takes the mean of the middle two, and the others the upper one |
| Counting durations in steps, and finding the value that 99% stay below | `audio`, `rendering` | One rounds up to its step, the other takes the middle of it |

The first two are single lines. The last two show the cost: the same word in two reports does not mean quite the same. Not all of this code will reach production.

It must be decided before code moves to `src/`, because the import rules are set up first ([SPEC-002](../specifications/features/SPEC-002-production-foundation.md), F-3).

## Decision drivers

- NFR-606: no repeated knowledge, and no structure without a present need.
- NFR-605: game logic stays free of the browser.
- NFR-601 and ADR-0005: the borders between domains keep their meaning.

## Considered options

### A. No shared folder: small helpers are repeated

Nothing to set up, and domains stay fully independent. For one line such as `wait`, a copy costs almost nothing. But copies drift apart, as the medians did, and every new case needs the same discussion.

### B. `app` passes helpers to the domains

Needs no change of ADR-0005, and is right for things that tests replace, such as time or storage. For a function that always does the same, it adds a parameter everywhere and hides a simple call.

### C. Put each helper into a domain that others may import

Needs no new folder. `settings` already offers its median this way. But then `rendering` imports `settings` for arithmetic, and `audio` and `storage` still may import nothing.

### D. A folder `src/shared` with strict rules for admission

One home, visible in the import table, and checked like the others. Its risk is well known: such folders attract everything that has no obvious place, and then connect domains that should be apart. Only its rules
prevent that, and some of them need review.

## Decision

Add one row to the table of ADR-0005. Every other folder may import `shared`.

| Folder | Holds | Pure | May import |
| --- | --- | --- | --- |
| `shared` | Small helpers that know nothing about the game | Yes, and timers are allowed | Nothing |

**Something enters `shared` only if all of these are true:**

1. At least two domains use it today. A helper that only one domain uses lives in that domain, and returns there when the second use disappears.
2. It can be explained without a word from the [glossary](../vision/glossary.md). Anything about notes, songs, or players belongs to a domain.
3. It keeps no state between calls in the module, and imports no package.
4. It has unit tests, which fix details such as the median of an even number of values.

**Form:** one file for each topic, named after it, such as `wait.ts` or `median.ts`. No `utils`, and no file that only collects exports.

**Checks:**

- The import rule, with `shared` in the table.
- A type check of `shared` without the browser's type definitions, in which only timers are declared in addition.
- The type check of `chart`, `formats`, `gameplay`, and `settings` stays without timers. It follows imports, so **game rules cannot use `wait`** through `shared`.

The four rules for admission are judged in review. The folder is created with its first content.

## Rationale

D is the only option that gives `wait` and the median one home without a false dependency (C) or parameters without a purpose (B). A is acceptable for one line, but the standard would need an exception that invites
more of them. The strict rules keep the folder small, and being unable to import anything keeps it from connecting domains.

## Consequences

- **Positive:** one definition and one test for each helper; the standard has an answer for every kind of repetition.
- **Negative:** a change in `shared` can affect every domain.
- **Negative:** review must keep it from growing. A check cannot tell whether a helper is about the game.
- **Revisit if:** it holds something that fails the rules, or a helper needs flags to serve its users.

**Changed with the acceptance:** a link from ADR-0005 to this record; the row "No home yet" and the example in the [quality standard](../development/code-quality.md#repeated-code);
F-1 and F-3 of SPEC-002, which name only the folders of ADR-0005; the architecture and production code rules. The feasibility application keeps its borders. Its repetitions are settled when a part is evaluated for
`src/`.

## Supporting evidence

**Verified** on 2026-12-28 with Biome 2.6.12 and the TypeScript of the feasibility application, in temporary files there that were removed afterwards:

- All eleven folders could import `shared`, and an import from `chart` into `shared` was refused.
- The existing check for pure folders refuses `setTimeout`. With timers declared for `shared` alone, `wait` passed, and use of `document` was refused.
- `gameplay` could import a median from `shared`, but importing `wait` was refused.

**Assumption:** the folder stays small. Only use will show it.

## References

[ADR-0005](0005-component-boundaries.md), [ADR-0009](0009-biome.md), [code quality](../development/code-quality.md).
