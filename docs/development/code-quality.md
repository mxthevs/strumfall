# Code quality

The standard for production code (NFR-606), and how existing code gets to `src/`. "The normal quality bar" in other documents
means this page. It applies to everything in `src/` and its tests. Spikes are exempt, and the feasibility application is measured against it when a
part of it is considered for production.

Agreed with the owner on 2026-12-28.

## The standard

Code is good enough when somebody who did not write it can understand it, change it in one place, and trust the tests to notice a
mistake.

| Quality | What it means here |
| --- | --- |
| **Readable** | Names use the [glossary](../vision/glossary.md) and say what a thing is for. A function reads from top to bottom, on one level of detail. Dense tricks are written out. A comment gives the reason, not a translation of the code |
| **One responsibility** | A function, module, or folder has one reason to change, and its purpose fits in one sentence without "and" |
| **Easy to change** | One change of behavior touches one place. State has one owner, and is as local as possible |
| **Testable** | Rules can be tested without a browser (NFR-605). What a function needs is passed to it: time, randomness, and storage too |
| **No more than needed** | No option, layer, or interface without a use that exists today |

These are judgments, and review makes them. Only complexity has a [limit that is checked](#the-complexity-limit), and
the [names of constants](#names-of-constants) inside functions have a rule that is checked.

## Names of constants

The case of a `const` shows what it is (owner's decision, 2026-12-28):

| A `const` | Case | Example |
| --- | --- | --- |
| At the top of a module, with a fixed value that is known when the code is written: a number, a text, a list, a table | `CONSTANT_CASE` | `const FILES_AT_ONCE = 100;` |
| At the top of a module, with something created when the code runs: a store, a worker, a connection | `camelCase` | `const store = openSettings();` |
| Holding a function | `camelCase`, or `PascalCase` for a component | `const toGain = (volume: number) => (volume / 100) ** 2;` |
| Inside a function or a method | `camelCase`, also when its value never changes | `const localValue = 5;` |

How the value is written does not matter: `new Map([[1, "green"]])` with fixed entries is a table, so it is in `CONSTANT_CASE`.

**Biome checks only the last row,** in `src/`, with its rule `useNamingConvention` in [`src/biome.json`](../../src/biome.json), and `pnpm run fix:style` can rename what it finds. The other rows depend on what a value means,
which a tool cannot see, so whoever writes the code follows them and review checks them.

## SOLID, without more structure than needed

SOLID is a set of questions to ask about a design. It does not ask for classes, and most of this project is functions and modules.

| Principle | Ask | Here, for example |
| --- | --- | --- |
| **Single responsibility** | Who would ask for a change of this code? If there are several answers, split it | Playing a song and writing the lines of the diagnostic report change for different reasons |
| **Open to extension** | Does a new case of something that is known to vary need changes in its users? | A new chart format is a new adapter (FR-106). Do this only where variation is documented |
| **Substitution** | Does every version of an interface keep the same promises? | The stored and the in-memory version of the storage pass the same contract tests |
| **Small interfaces** | Does a function receive more than it uses? | A panel that shows a score gets the score, not the whole player |
| **Dependencies point to the rules** | Does a rule know about the browser, storage, or drawing? | `app` passes song time to `gameplay` as a number ([ADR-0005](../decisions/0005-component-boundaries.md)) |

### Signs of too much structure

- An interface with one version, and no second one in tests or in an approved specification
- A class, factory, or manager where a function would do
- A layer that only passes calls on
- An option that nobody sets, or a general solution for one case
- Many tiny functions that can only be understood together

Where a principle and simplicity disagree, take the simpler code and split it when the second reason to change arrives.
In code that runs for every frame or schedules audio, a profile may justify less readable code
([quality attributes](../architecture/quality-attributes.md#resolving-conflicts)). Keep it small, and say why in a comment.

## Repeated code

**A piece of knowledge has one home.** Before writing a helper, search for one that exists. When the same code is in a second place, stop and answer these questions
in order:

1. **Is it the same knowledge?** If one copy changes, must the others change too? Equal names or similar lines are not enough: two functions named `open` may prepare different pages. If
   they would change for different reasons, leave them apart.
2. **Is it needed at all?** The platform, or a dependency that we already have, may offer it. A repeated wait may also hide that the code should react to an event.
3. **Where does it belong?** Take the first that fits:

| Used by | Home |
| --- | --- |
| One folder of `src/` | A module in that folder, named after what it does |
| Several folders, and it belongs to a domain | That domain, if [ADR-0005](../decisions/0005-component-boundaries.md) allows the imports. Otherwise `app` passes it or its result along |
| Several folders, and it knows nothing about the game | `shared`, if it meets every rule of [ADR-0018](../decisions/0018-shared-folder.md). If it does not, it stays in its domain, or the case goes to the owner |
| Several test files | A helper module in `tests/` |
| Several scripts | A module in `scripts/` |

**No collections.** A module named `utils`, `helpers`, or `common` attracts everything. Name it after its one topic, such as `wait.ts`.

**How many copies?** Rules, limits, formats, texts, and constants with a meaning: never two, because a difference between them is a defect. Small technical helpers: the second copy is
the moment to decide. If a copy stays on purpose, a comment says why and where the other one is.

**Do not share too early.** A shared function that needs a flag for each caller is two functions. Then the copies were better.

### Example: waiting

On 2026-12-28, the feasibility application defines the same one-line `wait(ms)` in five committed files: in `src/app`, `src/input`, twice in `checks/`, and in `scripts/`.

- **Same knowledge?** Yes. All of them mean "continue after this many milliseconds".
- **Needed?** To be asked for each use. Waiting for an event, where there is one, is better.
- **Home?** The two in `checks/` can share a module today. `app` could import one from `input`, but it has nothing to do with input. In `src/`, its home is `shared/wait.ts`, if at least two domains still need it there.

So five files should not each define it, and copying it to `src/` as it is would repeat the problem there.

## Bringing existing code to `src/`

Code from the feasibility application or a spike proved that something **works**. That does not make it production code, and it is never copied as it is without an evaluation. The owner decides
which parts are approved ([cleanup](roadmap.md#cleanup-before-production-code)). For each part:

1. **Evaluate it** against this page: responsibilities, readability, complexity, repeated code, borders, error handling, and tests. Also ask what the specification needs that it lacks, and what it does
   that nobody needs any more.
2. **Choose an outcome,** with a reason:

   | Outcome | When |
   | --- | --- |
   | **Move** | It already meets the standard |
   | **Refactor, then move** | The behavior is right, and the structure is not |
   | **Rewrite** | The structure is in the way, or the code comes from a spike. The old code serves as a reference |
   | **Leave out** | The game does not need it, such as measurements for the feasibility decision |

3. **Record it** in the implementation plan of the specification, before the first change:

   | Part | Outcome | Reason | Tests that protect its behavior |
   | --- | --- | --- | --- |

4. **Protect the behavior first.** If tests do not cover what must stay the same, add them and see them pass on the old code. Timing, audio, and drawing also need a measurement before and after
   ([testing rules](../../.claude/rules/testing.md)).
5. **Refactor in small steps,** without changing behavior in the same commit. A defect found on the way gets its own commit and regression test.
6. **Move it with its tests, and delete the original in the same change.** The move is a commit of its own, so that review can tell it from the refactoring.

"It worked in the feasibility application" is a reason to keep the behavior, never a reason to keep the structure.

## The complexity limit

Biome reports every function in `src/` with a cognitive complexity above **15**, its default. The measure grows with branches and loops, and more so when they are nested.

- Going over it means: look for a second responsibility, or name a step. Do not split a function only to please the tool.
- An exception needs a `biome-ignore` comment with the reason, and review judges the reason. A flat table of cases can be a good one.
- Staying under it proves nothing about responsibilities, names, or repetition. No tool used here finds repeated code either, so review searches for it.

The limit is in [`src/biome.json`](../../src/biome.json), because the feasibility application would inherit it from the root and is not held to it. Patterns in that file are relative to `src/`.
When the checks for the borders of ADR-0005 are set up ([SPEC-002](../specifications/features/SPEC-002-production-foundation.md), F-3), they go there too, or the limit moves to the root once `feasibility/` is gone.

**Verified** on 2026-12-28 with Biome 2.6.12 and temporary files in `src/`: a function at 15 passed, one at 18 failed, passed with a reason in its comment, and failed without one. The rules of the
root still applied: file names, braces, format, import cycles, and forgotten promises.

**Long functions and files have no limit.** One that no longer fits on a screen or two is a reason to look for a second responsibility.

## Review

Before the bundled `/code-review`, which mainly looks for defects, run `/simplify`, which looks for reuse and simpler code. It changes files, so read its changes, and run the checks
again. Then answer:

- [ ] Can each new module be described in one sentence without "and"?
- [ ] Did I search for existing code before adding a helper, and is nothing defined twice?
- [ ] Could any interface, option, or layer be removed today without loss?
- [ ] Is every fixed value of a module in `CONSTANT_CASE`, and nothing else?
- [ ] Does each exception from the complexity limit have a good reason?
- [ ] For code brought from elsewhere: is its outcome recorded, and is the original gone?
