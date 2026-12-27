# Automation plan

Prefer one reproducible command over a manual procedure. Tools are chosen with the stack in
Phase 2 and set up in Phase 5, unless spikes need them sooner. Nothing below is installed
unless its status says so. The [feasibility application](../../feasibility/README.md) of Phase 4 already uses several of them. That does not set them up for `src/`.

| Check | Purpose | Choose | Introduce | Status |
| --- | --- | --- | --- | --- |
| Documentation validation | Broken links and anchors, unlisted documents, undefined IDs | Phase 0 | Phase 0 | **Available** |
| Formatting | Consistent style without review effort | Phase 2 | Phase 5 | **Available** since Phase 4 for `scripts/` and the feasibility application, with Biome ([ADR-0009](../decisions/0009-biome.md)) |
| Linting | Likely defects; import rules between domains; file name casing; braces | Phase 2 | Phase 5 | **Available** since Phase 4 for `scripts/` and the feasibility application, with Biome ([ADR-0009](../decisions/0009-biome.md)) |
| Type checking | Contract errors | Phase 2 | Phase 5 | Planned, with TypeScript ([ADR-0001](../decisions/0001-typescript.md)) |
| Unit and integration tests | Logic and component behavior | Phase 2 | Phase 5 | Planned, with Vitest ([ADR-0008](../decisions/0008-test-tools.md)) |
| Browser and smoke tests | The real application works | Phase 2 | Phase 4 | **Available** for the feasibility application, with Vitest and Playwright ([ADR-0008](../decisions/0008-test-tools.md)) |
| Build verification | The production build succeeds | Phase 2 | Phase 5 | Planned, with Vite ([ADR-0002](../decisions/0002-vite.md)) |
| Dependency auditing | Known vulnerabilities | Phase 2 | Phase 5 | Planned, with `pnpm audit` ([ADR-0009](../decisions/0009-biome.md)) |
| License auditing | Incompatible or missing licenses | Phase 2 | Phase 5 | Planned, with `pnpm licenses` ([ADR-0009](../decisions/0009-biome.md)) |
| Network isolation test | No unexpected requests during import and play | Phase 2 | Phase 5 | Planned, with Playwright ([ADR-0008](../decisions/0008-test-tools.md)) |
| Performance regression | Budget violations | Phase 2 | Phase 6 | Planned, with our own tool ([ADR-0008](../decisions/0008-test-tools.md)); see RQ-033 |
| Graphics regression | Unintended visual changes | Phase 2 | Phase 6 | Planned; see RQ-032 |
| CI | Run all of the above on every change | Phase 2 | Phase 5 | Planned |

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

No workflow exists yet, because there is little to run. When CI is added it should call the same commands developers use, pin its actions, and request minimal
permissions. The documentation check can be its first job.
