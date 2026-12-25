---
paths:
  - "src/**"
  - "tests/**"
  - "prototypes/**"
  - "docs/testing/**"
---

# Testing rules

- Every acceptance criterion maps to a test, or to a named manual check with a reason it is
  not automated.
- Fix a bug by first writing a test that fails because of it.
- Test at the lowest level that can catch the failure. Use a real browser only for what
  needs one.
- Tests must be deterministic: control time, randomness, and input. Do not use sleeps or
  retries to hide flakiness.
- Never weaken, skip, or delete a test to get a pass. If the test is wrong, say why in the
  change.
- User-visible flows need a smoke test that runs the application, not only a build.
- Changes to gameplay timing, audio, rendering, or library scanning need a before/after
  measurement recorded as `docs/testing/performance-budgets.md` describes.
- Use synthetic fixtures only, following `docs/testing/test-fixtures.md`.
- Report the exact command, the environment when it matters, and the actual result.
  "Not run" is an acceptable report; an implied pass is not.
- Update `docs/testing/compatibility-matrix.md` only with linked evidence.
