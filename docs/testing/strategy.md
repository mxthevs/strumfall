# Testing strategy

## Philosophy

- Tests exist to give justified confidence, so we test what could realistically break.
- Most of the hard logic (parsing, timing, judgment, scoring) can be separated from the
  browser. It should be, and tested heavily at low cost.
- What only a browser can show (audio, rendering, file access, input) is tested in a real
  browser and measured.
- Some qualities, such as feel and visual appeal, need a person. Playtesting is part of the
  strategy, not a fallback.
- An unrun test is reported as unrun.

## Levels

| Level | Covers | Runs |
| --- | --- | --- |
| Unit | Parsing, tempo maps, judgment, scoring | Every change |
| Contract | Every format adapter meets the same domain-model expectations | Every change |
| Integration | Cooperation between domains, such as import to index | Every change |
| Browser | Real file, audio, input, and rendering APIs | Every change where practical |
| Smoke | The application starts, loads a synthetic song, and plays it | Every change |
| Regression | Every fixed defect | With its level |
| Performance | [Budgeted metrics](performance-budgets.md) | Relevant changes and milestones |
| Compatibility | Interpretation compared with reference games | Adapter changes and milestones |
| Playtest | Feel, readability, visual quality | Milestones and gameplay features |

Tool selection belongs to Phase 2 (RQ-027). Fixture rules are in
[test-fixtures.md](test-fixtures.md).

## Risks that deserve the most testing

1. Timing: tick-to-time conversion, clock drift, calibration sign errors.
2. Format semantics: HOPO rules, sustain cutoffs, star power phrases.
3. Malformed input: user files are untrusted and often irregular.
4. Privacy: no network requests that carry user content.
5. Frame consistency under heavy note density and effects.

## Available browsers

Target engines are decided in RQ-012, and how agents reach these browsers in RQ-037.

| Engine | Where | Status |
| --- | --- | --- |
| Gecko | Firefox 162.0.2 on the owner's Windows PC, `C:\Program Files\Mozilla Firefox\firefox.exe` | Installed; agent access from WSL2 not set up |
| Blink | A Chromium-based browser on the same PC | To be installed if needed |
| WebKit | Safari, tested by the owner | Once a published version exists |

## Playtests

Record the build, environment, content type (without identifying copyrighted works), what was
tested, observations, and decisions. Turn defects into issues and, where possible, regression
tests.

The owner may playtest with their own content. That content is never committed or attached to
an issue.

## Reporting

State the command, environment when relevant, result, and anything not run. Keep results that
support a decision or milestone in the related spec, spike report, or finding.
