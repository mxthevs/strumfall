# Tests

Automated tests of the game and their fixtures. The folders mirror `src/`, and the name of a file says where it runs
([SPEC-002](../docs/specifications/features/SPEC-002-production-foundation.md), F-2):

| Name | Runs in |
| --- | --- |
| `*.test.ts` | Node.js |
| `*.browser.test.ts`, `*.browser.test.tsx` | Chromium, with Vitest |
| `smoke/*.spec.ts` | Playwright's Chromium and Firefox, with the real build |
| `pages/` | Nowhere on its own: check pages that use the code of the game. One saves synthetic values, and `pages/audio/` plays synthetic songs and judges what is heard. Smoke tests use them, and a person in Safari. They are never part of the game |

- What to test, and at which level: [testing strategy](../docs/testing/strategy.md)
- `audio/` also has what other audio tests and the check page share: a stand-in for the sound device (`test-output.ts`), longer files made from the fixtures (`long-files.ts`), and a judge of song time (`clock-error.ts`)
- Fixtures: [fixtures/](fixtures/README.md)
- The feasibility application has its own tests in [`feasibility/tests/`](../feasibility/README.md).
