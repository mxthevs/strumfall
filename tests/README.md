# Tests

Automated tests of the game and their fixtures. The folders mirror `src/`, and the name of a file says where it runs
([SPEC-002](../docs/specifications/features/SPEC-002-production-foundation.md), F-2):

| Name | Runs in |
| --- | --- |
| `*.test.ts` | Node.js |
| `*.browser.test.ts`, `*.browser.test.tsx` | Chromium, with Vitest |
| `smoke/*.spec.ts` | Playwright's Chromium and Firefox, with the real build |

- What to test, and at which level: [testing strategy](../docs/testing/strategy.md)
- Fixtures: [fixtures/](fixtures/README.md)
- The feasibility application has its own tests in [`feasibility/tests/`](../feasibility/README.md).
