---
paths:
  - "src/**"
  - "tests/**"
  - "feasibility/**"
  - "prototypes/**"
  - "docs/testing/**"
---

# Testing rules

- Every acceptance criterion maps to a test, or to a named manual check with a reason it is
  not automated.
- Fix a bug by first writing a test that fails because of it.
- Test at the lowest level that can catch the failure. Use a real browser only for what
  needs one.
- **Every test must give the same result on every run and every computer.** If something outside
  the test can change its result, the test sets that thing itself. Before writing one, check it
  against the table in `docs/testing/strategy.md#repeatable-tests`: order of files, time, texts
  that go away, saved data, randomness, and what the computer offers.
- Wait for a state that stays, not for a moment that passes. Never use a sleep, a retry, or a
  longer timeout to hide an unstable test.
- A test that reads the disk, depends on time, or watches a changing page must pass repeated
  runs before it is committed. Report how many runs, and under which conditions.
- An unstable test is a defect, in the test or in the product. Find out which, with evidence,
  before changing either.
- Never weaken, skip, or delete a test to get a pass. If the test is wrong, say why in the
  change.
- User-visible flows need a smoke test that runs the application, not only a build.
- Changes to gameplay timing, audio, rendering, or library scanning need a before/after
  measurement recorded as `docs/testing/performance-budgets.md` describes.
- Use synthetic fixtures only, following `docs/testing/test-fixtures.md`.
- Report the exact command, the environment when it matters, and the actual result.
  "Not run" is an acceptable report; an implied pass is not.
- Update `docs/testing/compatibility-matrix.md` only with linked evidence.
