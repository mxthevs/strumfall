# Tests

Automated tests of the game and their fixtures. The folders mirror `src/`, and the name of a file says where it runs
([SPEC-002](../docs/specifications/features/SPEC-002-production-foundation.md), F-2):

| Name | Runs in |
| --- | --- |
| `*.test.ts` | Node.js |
| `*.browser.test.ts`, `*.browser.test.tsx` | Chromium, with Vitest |
| `smoke/*.spec.ts` | Playwright's Chromium and Firefox, with the real build |
| `pages/` | Nowhere on its own: check pages that use the code of the game. One saves synthetic values, `pages/audio/` plays synthetic songs and judges what is heard, `pages/picture/` judges how a synthetic scene is drawn, `pages/calibration/` calibrates with a made-up player, and `pages/highway/` shows every kind of note with each choice. Smoke tests use them, and a person in Safari. They are never part of the game |

- What to test, and at which level: [testing strategy](../docs/testing/strategy.md)
- `audio/` also has what other audio tests and the check page share: a stand-in for the sound device (`test-output.ts`), longer files made from the fixtures (`long-files.ts`), and a judge of song time (`clock-error.ts`)
- `rendering/` has the synthetic scene (`test-view.ts`) and the judge of frame times (`frame-times.ts`) that its tests and the check page share. The feasibility application uses the judge too. `leave-out-drawing.ts` is for browser tests that are not about the picture, and `smoke/graphics.ts` the same for smoke tests
- `formats/cases.ts` has one synthetic chart per documented feature, with the expected result written by hand. `build-files.ts` builds the files, also for the feasibility application
- `library/library-page.ts` is a page of the game without a browser, `library/fake-folder.ts` a folder that such a page remembers, and `library/files.ts` builds song folders
- `smoke/songs.ts` writes song folders and goes through the menus to a song. `scripted-player.ts` plays it with real key events by the clock of the sound output, and `sound.ts` replaces an output that is missing. The feasibility application uses the last two as well
- Fixtures: [fixtures/](fixtures/README.md)
- The feasibility application has its own tests in [`feasibility/tests/`](https://github.com/mxthevs/strumfall/blob/feasibility-final/feasibility/README.md).
