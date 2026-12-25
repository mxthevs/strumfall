---
name: testing
description: Plan, write, and run tests, spikes, and measurements. Use for unit, integration, contract, browser, smoke, regression, performance, or compatibility testing, and for technical spikes.
---

# Testing

**Purpose:** produce trustworthy evidence about how the software behaves.

**Use when** defining a testing strategy, writing or running tests, reproducing a bug,
measuring performance, checking chart compatibility, or running a spike.

**Inputs:** the behavior or hypothesis under test, its acceptance criteria or budget, and the
environment.

## Choose the kind of test

| Kind | Use it for |
| --- | --- |
| Unit | Pure logic: parsing, timing math, scoring |
| Integration | Several components working together |
| Contract | Every format adapter meeting the same domain-model expectations |
| Browser | Behavior that needs real browser APIs |
| Smoke | The application starts and its critical path works |
| Regression | A fixed defect staying fixed |
| Performance | A budgeted metric under a documented workload |
| Compatibility | Behavior compared with a reference application or format source |

## Workflow

1. State what would count as failure before running anything.
2. Pick the lowest level that can detect that failure.
3. Create synthetic fixtures following `docs/testing/test-fixtures.md`.
4. Write the test. Check that it can fail: run it against the bug, or break the behavior
   briefly.
5. Run it and capture the exact command and output.
6. For performance, follow the procedure in `docs/testing/performance-budgets.md`: record
   the environment, repeat runs, and report the distribution rather than only the average.
7. For compatibility, record the reference application and version, and update
   `docs/testing/compatibility-matrix.md` with linked evidence.
8. For a spike, write the hypothesis first and fill in the report from
   `prototypes/README.md`. A disproved hypothesis is a useful result.
9. Investigate failures and flakiness. Report what you could not run and why.

**Outputs:** tests or a spike report, plus a results summary with commands, environment,
outcomes, and gaps.

## Quality checks

- The tests are deterministic and fail for the right reason.
- Assertions check behavior, not implementation details.
- No result is estimated, extrapolated without saying so, or invented.
- No real songs, charts, or audio were committed.

**Complete when** each targeted criterion has an actual result, including failures, and the
gaps are stated.
