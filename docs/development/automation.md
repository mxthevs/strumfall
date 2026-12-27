# Automation plan

Prefer one reproducible command over a manual procedure. Tools are chosen with the stack in
Phase 2 and set up in Phase 5, unless spikes need them sooner. Nothing below is installed
unless its status says so. The [feasibility application](../../feasibility/README.md) of Phase 4 already uses several of them. That does not set them up for `src/`.

| Check | Purpose | Choose | Introduce | Status |
| --- | --- | --- | --- | --- |
| Documentation validation | Broken links and anchors, unlisted documents, undefined IDs | Phase 0 | Phase 0 | **Available** |
| Formatting | Consistent style without review effort | Phase 2 | Phase 5 | **Available** since Phase 4 for `scripts/` and the feasibility application, with Biome ([ADR-0009](../decisions/0009-biome.md)) |
| Linting | Likely defects; import rules between domains; file name casing; braces | Phase 2 | Phase 5 | **Available** since Phase 4 for `scripts/` and the feasibility application, with Biome ([ADR-0009](../decisions/0009-biome.md)) |
| Type checking | Contract errors | Phase 2 | Phase 5 | **Available** for the feasibility application, with TypeScript ([ADR-0001](../decisions/0001-typescript.md)) |
| Unit and integration tests | Logic and component behavior | Phase 2 | Phase 5 | **Available** for the feasibility application, with Vitest ([ADR-0008](../decisions/0008-test-tools.md)) |
| Browser and smoke tests | The real application works | Phase 2 | Phase 4 | **Available** for the feasibility application, with Vitest and Playwright ([ADR-0008](../decisions/0008-test-tools.md)) |
| Build verification | The production build succeeds | Phase 2 | Phase 5 | **Available** for the feasibility application, with Vite ([ADR-0002](../decisions/0002-vite.md)) |
| Dependency auditing | Known vulnerabilities | Phase 2 | Phase 5 | **Available** for all packages, with `pnpm audit` ([ADR-0009](../decisions/0009-biome.md)) |
| License auditing | Incompatible or missing licenses | Phase 2 | Phase 5 | **Available** for all packages, with `pnpm licenses` ([ADR-0009](../decisions/0009-biome.md)) |
| Network isolation test | No unexpected requests during import and play | Phase 2 | Phase 5 | **Available** for the feasibility application, with Playwright ([ADR-0008](../decisions/0008-test-tools.md)) |
| Performance regression | Budget violations | Phase 2 | Phase 6 | Planned, with our own tool ([ADR-0008](../decisions/0008-test-tools.md)); see RQ-033 |
| Graphics regression | Unintended visual changes | Phase 2 | Phase 6 | Planned; see RQ-032 |
| CI | Run all of the above on every change | Phase 2 | Phase 5 | **Proven** on 2026-12-27: it can pass, and notices a mistake. One [unstable test](#known-unstable-test) can still fail it |

## All checks

```bash
pnpm run verify
```

Runs every script of the root `package.json` whose name begins with `verify:`, one after the other, and goes on after a failure so that all problems show at once. A new check needs only a new
script with such a name. Run it after `pnpm install`. The [browsers of Playwright](../../feasibility/README.md#commands) and a network connection are needed too.

| Script | Checks |
| --- | --- |
| `verify:audit` | Known vulnerabilities, with `pnpm audit`. **Any severity in any package fails,** packages of spikes included. An exception needs the owner's approval, and is written with its reason under `audit.ignore` in `pnpm-workspace.yaml` |
| `verify:docs` | [The documentation](#documentation-check) |
| `verify:feasibility` | `pnpm run verify` of the [feasibility application](../../feasibility/README.md): style, borders, types, tests, the build, and the smoke tests with the privacy checks |
| `verify:licenses` | The licenses that packages state about themselves, against [the accepted ones](../licensing/policy.md#dependencies). `pnpm licenses` lists only packages installed for the current operating system |
| `verify:style` | Format and lint of all code except spikes |

A new advisory can make `verify` fail although nothing changed here.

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

**Status: approved by the owner on 2026-12-27 (G3). Proven on the same day:** it can pass, and notices a mistake ([first runs](#first-runs)). One [unstable test](#known-unstable-test) can still fail it. The option for `prove` has not run on GitHub yet.

[`verify.yml`](../../.github/workflows/verify.yml) runs `pnpm run verify` on GitHub Actions for every push to any branch, and on demand. On demand, it can also run `pnpm run prove` of the feasibility application, which makes deliberate mistakes.

- **No pull request trigger for now.** Every branch is pushed to this repository, so it would run everything twice. Add it when somebody contributes from a fork.
- **Actions are pinned** to a full commit and listed in the [notices](../licensing/third-party-notices.md). The workflow may only read the repository, and uses no secrets.
- **Settings of the repository** (owner, 2026-12-27): only these two actions may run, only when pinned to a commit, and runs of outside contributors need approval.
- GitHub now prefers a [lockfile for actions](https://docs.github.com/en/actions/concepts/security/workflow-dependency-lockfiles) to pinned commits. It needs another tool, and its main advantage is for actions that use other actions. Our two do not.

### Cost

The repository is public, and standard runners are free for public repositories. **Fact** ([billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions), read on 2026-12-27).

### First runs

**Verified** on 2026-12-27, on `ubuntu-26.04`:

| Run | Result | Job |
| --- | --- | --- |
| [Build `2c326cf`](https://github.com/mxthevs/strumfall/actions/runs/52166632591) | **Failed.** 443 tests passed. Smoke tests: 90 passed, 1 failed, 17 skipped | 198 s, of which 154 s for `pnpm run verify` |
| [A deliberate mistake](https://github.com/mxthevs/strumfall/actions/runs/52167547060), a wrong unit test on a temporary branch | Failed, as it should, and named the test | 50 s |
| [Build `e5c8108`](https://github.com/mxthevs/strumfall/actions/runs/52169636269), with the defect corrected | **Passed.** 451 tests passed. Smoke tests: 91 passed, 17 skipped | 179 s, of which 147 s for `pnpm run verify` |
| [Build `e816adc`](https://github.com/mxthevs/strumfall/actions/runs/52170053359), which changed only this document | **Failed,** by the [unstable test](#known-unstable-test). 451 tests passed. Smoke tests: 90 passed, 1 failed, 17 skipped | Not recorded |

**Why the first one failed.** It found a real defect. The game took the sample rate of the first audio file that the browser listed, and that order depends on the disk. The test song has files of 44100 Hz and 48000 Hz, so the test of AC-7 passed on the typical PC and failed on GitHub.
Since `45f8fab`, the rate that most of the readable files have counts, and the higher one in a tie ([SPEC-001](../specifications/features/SPEC-001-feasibility-application.md), F-11).

### Known unstable test

"Ending a song early shows what was played" in `play.spec.ts` waits for the text "Hits 1, misses 0.", which failed once on GitHub, in Firefox. **Verified** on 2026-12-27 on the typical PC: 30 of 30 runs passed in Firefox with two processor cores.
When the wait began 0 to 900 ms later, 1 of 40 runs failed in the same way, in Chromium. **Hypothesis:** the text is shown for only half a second, until the next note, and Playwright looks once per second after its first tries, so it can miss it.

A failure of this test alone says nothing about the change that was pushed. It is not corrected yet.

### What CI does not prove

- **Safari, and the installed Edge and Firefox.** CI has only Playwright's own Chromium and Firefox.
- **The real guitar, and real sound.** Tests that need a sound output are skipped in Playwright's Firefox where it has none. **A skipped test has not passed.** Report both numbers.
- **Frame rate and timing on real computers** ([procedure](../testing/performance-budgets.md#measurement-procedure)).

These stay with our own measuring tool and the owner ([ADR-0008](../decisions/0008-test-tools.md)).
