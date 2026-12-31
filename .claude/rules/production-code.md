---
paths:
  - "src/**"
---

# Production code rules

The standard, with examples, is in `docs/development/code-quality.md`. Read it before the first change in `src/`.

- Write for the next reader: clear names, one level of detail per function, no dense tricks.
- Write fixed values at the top of a module (numbers, texts, lists, tables) in `CONSTANT_CASE`. Functions,
  things created when the code runs, such as a store or a worker, and every constant inside a function stay
  in `camelCase`, and components in `PascalCase`. Biome checks only constants inside functions.
- Give each function and module one responsibility. If its purpose needs an "and", split it.
- Use SOLID as questions, not as a structure to build. No class, interface, option, or layer
  without a use that exists today.
- Pass in what a function needs, and nothing more. Rules never reach for the browser,
  storage, or the clock.
- **Search before you write a helper.** When the same knowledge is needed in a second place, give
  it one home instead of a copy. Helpers that know nothing about the game go to `src/shared`, if
  they meet every rule of `docs/decisions/0018-shared-folder.md`.
- Do not merge code that only looks alike, and do not create `utils`, `helpers`, or `common`.
- **Never copy code from a spike, or from the feasibility application at its tag, as it is.** Evaluate each part, record
  whether to move, refactor, rewrite, or leave it out, protect its behavior with tests, and delete the
  original in the change that moves it.
- Keep cognitive complexity at 15 or below. An exception needs a `biome-ignore` comment with
  its reason.
- Refactor and change behavior in separate commits.
