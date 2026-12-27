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
| CI | Run all of the above on every change | Phase 2 | Phase 5 | Written, but **not proven**: it has not run on GitHub yet |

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

**Status: approved by the owner on 2026-12-27 (G3), and not proven yet.** The first run on GitHub needs a push, which the owner approves separately.

[`verify.yml`](../../.github/workflows/verify.yml) runs `pnpm run verify` on GitHub Actions for every push to any branch, and on demand. On demand, it can also run `pnpm run prove` of the feasibility application, which makes deliberate mistakes.

- **No pull request trigger for now.** Every branch is pushed to this repository, so it would run everything twice. Add it when somebody contributes from a fork.
- **Actions are pinned** to a full commit and listed in the [notices](../licensing/third-party-notices.md). The workflow may only read the repository, and uses no secrets.
- GitHub now prefers a [lockfile for actions](https://docs.github.com/en/actions/concepts/security/workflow-dependency-lockfiles) to pinned commits. It needs another tool, and its main advantage is for actions that use other actions. Our two do not.

### Cost

Standard runners are free for public repositories. In a private one, runs count against the plan of the account. **Fact** ([billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions),
[prices](https://docs.github.com/en/billing/reference/actions-runner-pricing), read on 2026-12-27): the plan includes an amount of money, not of minutes, and each job is rounded up to a whole minute.

| | GitHub Free | GitHub Pro |
| --- | --- | --- |
| Included each month | $12 | $18 |
| Minutes on our runner, Linux with 2 cores, at $0.006 | 2,000 | 3,000 |
| Runs of 6 minutes | About 330 | About 500 |

Six minutes is an **assumption** until the first run. On the typical PC on 2026-12-27, `pnpm run verify` took 140 s, and 148 s when limited to two processor cores. Installing the packages and browsers comes on top. Without a payment method, GitHub blocks further runs once the amount is used up.

### Known unstable test

"values set by hand survive a restart of the browser" in [`calibration.spec.ts`](../../feasibility/tests/calibration.spec.ts) can fail without a change. On 2026-12-27 it failed in one of four full runs on the typical PC, and in 5 of 60
repetitions with ten at once. Tests are never repeated to hide this, so it can fail CI too. Two things seem to cause it:

- **The field for a value can jump back** to the value before, if the player types again at once. In a throwaway copy, `useLayoutEffect` instead of `useEffect` in `calibration-panel.tsx` left 1 failure in 120.
- **Hypothesis for that one:** the test closes the browser without waiting until the last value is saved.

### What CI does not prove

- **Safari, and the installed Edge and Firefox.** CI has only Playwright's own Chromium and Firefox.
- **The real guitar, and real sound.** Tests that need a sound output are skipped in Playwright's Firefox where it has none. **A skipped test has not passed.** Report both numbers.
- **Frame rate and timing on real computers** ([procedure](../testing/performance-budgets.md#measurement-procedure)).

These stay with our own measuring tool and the owner ([ADR-0008](../decisions/0008-test-tools.md)).
