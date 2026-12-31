# Automation plan

Prefer one reproducible command over a manual procedure. Nothing below is installed unless its status says so.

| Check | Purpose | Choose | Introduce | Status |
| --- | --- | --- | --- | --- |
| Documentation validation | Broken links and anchors, unlisted documents, undefined IDs | Phase 0 | Phase 0 | **Available** |
| Formatting | Consistent style without review effort | Phase 2 | Phase 5 | **Available** for all code, with Biome ([ADR-0009](../decisions/0009-biome.md)) |
| Linting | Likely defects; import rules between domains; file name casing; braces | Phase 2 | Phase 5 | **Available** for all code, with Biome ([ADR-0009](../decisions/0009-biome.md)) |
| Type checking | Contract errors | Phase 2 | Phase 5 | **Available,** with TypeScript ([ADR-0001](../decisions/0001-typescript.md)) |
| Unit and integration tests | Logic and component behavior | Phase 2 | Phase 5 | **Available,** with Vitest ([ADR-0008](../decisions/0008-test-tools.md)) |
| Browser and smoke tests | The real application works | Phase 2 | Phase 4 | **Available,** with Vitest and Playwright ([ADR-0008](../decisions/0008-test-tools.md)) |
| Build verification | The production build succeeds | Phase 2 | Phase 5 | **Available,** with Vite ([ADR-0002](../decisions/0002-vite.md)) |
| Dependency auditing | Known vulnerabilities | Phase 2 | Phase 5 | **Available** for all packages, with `pnpm audit` ([ADR-0009](../decisions/0009-biome.md)) |
| License auditing | Incompatible or missing licenses | Phase 2 | Phase 5 | **Available** for all packages, with `pnpm licenses` ([ADR-0009](../decisions/0009-biome.md)) |
| Network isolation test | No unexpected requests during import and play | Phase 2 | Phase 5 | **Available,** with Playwright ([ADR-0008](../decisions/0008-test-tools.md)) |
| Performance regression | Budget violations | Phase 2 | Phase 6 | Planned, with our own tool ([ADR-0008](../decisions/0008-test-tools.md)); see RQ-033 |
| Graphics regression | Unintended visual changes | Phase 2 | Phase 6 | Planned; see RQ-032 |
| CI | Run all of the above on every change | Phase 2 | Phase 5 | **Proven** on 2026-12-27: it passes, and notices a mistake ([first runs](#first-runs)) |

## All checks

```bash
pnpm run verify
```

Runs every script of the root `package.json` whose name begins with `verify:`, one after the other, and goes on after a failure so that all problems show at once. A new check needs only a new
script with such a name. Run it after `pnpm install`. A network connection and the browsers of Playwright are needed too: `pnpm exec playwright install chromium firefox`, once.

| Script | Checks |
| --- | --- |
| `verify:audit` | Known vulnerabilities, with `pnpm audit`. **Any severity in any package fails.** An exception needs the owner's approval, and is written with its reason under `audit.ignore` in `pnpm-workspace.yaml` |
| `verify:docs` | [The documentation](#documentation-check) |
| `verify:game` | [The game](#commands-of-the-game): borders, types, tests, the build, and the smoke tests with the privacy checks. One after the other, and the tests of the sound alone at the end, because they play in real time |
| `verify:licenses` | The licenses that packages state about themselves, against [the accepted ones](../licensing/policy.md#dependencies). `pnpm licenses` lists only packages installed for the current operating system |
| `verify:style` | Format and lint of all code. In `src/` also the [complexity limit](code-quality.md#the-complexity-limit) |

A new advisory can make `verify` fail although nothing changed here.

## Commands of the game

Run them in the root, after `pnpm install`.

| Command | Does |
| --- | --- |
| `pnpm run dev` | Development server. It has the isolation headers, but not the security policy |
| `pnpm run check` | Format, lint, file names, borders between folders, and types |
| `pnpm run test` | Tests in Node.js and in Chromium, with Vitest |
| `pnpm run build` | Builds into `dist/`, with the licenses of its packages. Refuses a license that is [not accepted](../licensing/policy.md#dependencies), and code that mentions WebRTC |
| `pnpm run smoke` | Tests the build in Playwright's Chromium and Firefox. Needs a build |
| `pnpm run serve` | Serves the build at `http://localhost:4300/` with all headers. `/check` also tries every way to send data out, `/checks/` saves synthetic values, `/checks/highway/` shows every kind of note, `/checks/calibration/` lets a made-up player calibrate, `/checks/audio/` plays synthetic songs and judges what is heard ([addresses for other cases](../../tests/pages/audio/main.ts)), `/checks/playing/` [measures the whole game](#checks-in-the-installed-browsers), and `/checks/picture/` judges how a synthetic scene is drawn |
| `pnpm run build:hosted` | Builds only the measurement page into `dist-hosted/`, with relative addresses, for a private hosted copy. Such a page reaches computers that cannot open our server. It has no protection against direct connections, plays only a synthetic song, and opens no content of a user |
| `pnpm run prove` | Makes deliberate mistakes in a copy, to prove that the checks, the protections, and the test of the log notice them. For changes to the checks |

## Checks in the installed browsers

Playwright has browsers of its own. The installed Edge and Firefox on Windows are controlled from WSL2 by our own tool ([ADR-0008](../decisions/0008-test-tools.md)) in `scripts/windows/`. It starts them with a new profile, so the person's own is not touched. All of it needs a build.

| Command | Does |
| --- | --- |
| `node scripts/windows/check-page.mjs edge playing --options seconds=20` | Lets a made-up player play a dense song in the game, and judges notes, sound, song clock, and frames by the [approved limits](../testing/performance-budgets.md). Without options, two songs of two and five minutes |
| `node scripts/windows/check-page.mjs edge playing --options "seconds=75&songs=20" --memory --minutes 40` | Plays 20 songs in one session, each with a pause, and reads the memory of the browser |
| `node scripts/windows/check-page.mjs edge audio --options seconds=30` | Judges the sound. Without options, the long song takes five minutes |
| `node scripts/windows/check-page.mjs edge calibration` | Lets a made-up player calibrate |
| `node scripts/windows/check-page.mjs edge picture --options seconds=10` | Judges how a synthetic scene is drawn |
| `node scripts/windows/check-library.mjs edge` | Measures library and song list with 5,000 synthetic songs |

`firefox` instead of `edge` uses the other browser. Run one at a time when times are measured. The windows are hidden: `--visible` opens one and brings it to the front, which a measurement of frames needs. The first lines of `check-page.mjs` list every option.

## Documentation check

```bash
node scripts/check-docs.mjs
```

`pnpm check:docs` does the same. The script uses only Node.js built-in modules. Using Node.js here is a convenience and does not
select a project stack. The script checks local links and heading anchors, that every
document in `docs/` is reachable from the documentation map, that referenced FR, NFR, and RQ
IDs exist and are defined once, and that skills and rules have valid frontmatter. It does not
check external links or whether the content is correct.

## CI

**Status: approved by the owner on 2026-12-27 (G3). Proven on the same day:** it passes, and notices a mistake ([first runs](#first-runs)). The option for `prove` has not run on GitHub yet.

[`verify.yml`](../../.github/workflows/verify.yml) runs `pnpm run verify` on GitHub Actions for every push to any branch, and on demand. On demand, it can also run `pnpm run prove`, which makes deliberate mistakes.
For a test that fails only now and then, `gh workflow run verify.yml --ref <branch> -f repeat=true` runs the whole part of the game on 10 computers at once instead. A single test repeated alone is not enough: the failure can need the load of the others.

- **No pull request trigger for now.** Every branch is pushed to this repository, so it would run everything twice. Add it when somebody contributes from a fork.
- **Actions are pinned** to a full commit and listed in the [notices](../licensing/third-party-notices.md). The workflow may only read the repository, and uses no secrets.
- **Settings of the repository** (owner, 2026-12-27): only these two actions may run, only when pinned to a commit, and runs of outside contributors need approval.
- GitHub now prefers a [lockfile for actions](https://docs.github.com/en/actions/concepts/security/workflow-dependency-lockfiles) to pinned commits. It needs another tool, and its main advantage is for actions that use other actions. Our two do not.
- **A virtual display** (`xvfb-run`). Playwright's Firefox offers WebGL 2, which the highway needs, only if there is one. Its headless mode does not help.

### Cost

The repository is public, and standard runners are free for public repositories. **Fact** ([billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions), read on 2026-12-27).

### First runs

**Verified** on 2026-12-27, on `ubuntu-26.04`:

| Run | Result | Job |
| --- | --- | --- |
| [Build `2c326cf`](https://github.com/mxthevs/strumfall/actions/runs/52166632591) | **Failed.** 443 tests passed. Smoke tests: 90 passed, 1 failed, 17 skipped | 198 s, of which 154 s for `pnpm run verify` |
| [A deliberate mistake](https://github.com/mxthevs/strumfall/actions/runs/52167547060), a wrong unit test on a temporary branch | Failed, as it should, and named the test | 50 s |
| [Build `e5c8108`](https://github.com/mxthevs/strumfall/actions/runs/52169636269), with the defect corrected | **Passed.** 451 tests passed. Smoke tests: 91 passed, 17 skipped | 179 s, of which 147 s for `pnpm run verify` |
| [Build `e816adc`](https://github.com/mxthevs/strumfall/actions/runs/52170053359), which changed only this document | **Failed,** by an unstable test, corrected since ([repeatable tests](../testing/strategy.md#repeatable-tests)). 451 tests passed. Smoke tests: 90 passed, 1 failed, 17 skipped | Not recorded |
| [Build `89eab1b`](https://github.com/mxthevs/strumfall/actions/runs/52413385296), the first with the highway, on 2026-12-29 | **Failed,** because Firefox had no display and so no WebGL 2. 494 tests passed. Smoke tests: 89 passed, 13 failed, 18 skipped | Not recorded |

**Why the first one failed.** It found a real defect. The game took the sample rate of the first audio file that the browser listed, and that order depends on the disk. The test song has files of 44100 Hz and 48000 Hz, so the test of AC-7 passed on the typical PC and failed on GitHub.
`45f8fab` corrected it with a rule for the files. Since 2026-12-29, the rate of the sound device counts instead ([SPEC-001](../specifications/features/SPEC-001-feasibility-application.md), F-11).

**Why the first with the highway failed.** The same 13 tests fail on the typical PC when Firefox gets no display, and all of them pass with a virtual one. [Build `ac2d026`](https://github.com/mxthevs/strumfall/actions/runs/52415638526) has one and **passed:** 494 tests, and 102 smoke tests with 18 skipped.

### What CI does not prove

- **Safari, and the installed Edge and Firefox.** CI has only Playwright's own Chromium and Firefox.
- **The real guitar, and real sound.** Tests that need a sound output are skipped in Playwright's Firefox where it has none. **A skipped test has not passed.** Report both numbers.
  **A virtual sound output would let 11 of the 19 skipped tests run,** but is not in use. Tried on 2026-12-28 on the typical PC, with the system package `pulseaudio` and its `module-null-sink`. It needs `norewinds=1`, or Firefox can take 2 s to open the output instead of about 35 ms.
  With it, 1 of 80 runs of these tests failed, because the page stopped answering. The cause is unknown: 1922 outputs opened without the game did not repeat it. Such a test would [fail at random](../testing/strategy.md#repeatable-tests). The other 8, of the audio check page, stopped in the same way more often, in 2 of 26 runs.
- **Frame rate and timing on real computers** ([procedure](../testing/performance-budgets.md#measurement-procedure)).

These stay with our own measuring tool and the owner ([ADR-0008](../decisions/0008-test-tools.md)).
