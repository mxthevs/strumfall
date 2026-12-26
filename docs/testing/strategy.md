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

Tools, and what each is for, are in [ADR-0008](../decisions/0008-test-tools.md). Fixture rules are in
[test-fixtures.md](test-fixtures.md).

## Risks that deserve the most testing

1. Timing: tick-to-time conversion, clock drift, calibration sign errors.
2. Format semantics: HOPO rules, sustain cutoffs, star power phrases.
3. Malformed input: user files are untrusted and often irregular.
4. Privacy: no network requests that carry user content.
5. Frame consistency under heavy note density and effects.

## Available browsers

Approved targets are in [RES-001](../research/findings/RES-001-target-browsers.md). Agents can control the Windows browsers from WSL2 as shown in
[SPK-001](../../prototypes/SPK-001-windows-browser-access/README.md).

| Engine | Where | Status |
| --- | --- | --- |
| Gecko | Firefox 162.0.2 on the owner's Windows PC, `C:\Program Files\Mozilla Firefox\firefox.exe` | Agent access works |
| Blink | Edge 159 on the same PC | Agent access works; no other Chromium browser is needed |
| WebKit | Safari on the owner's MacBook Air M1, tested by the owner | Available now |
| Blink | Chrome on the MacBook Air M1, tested by the owner | Available now |
| Blink | Chrome on the minimum tested PC, tested by the owner | Pending, through hosted pages |
| Gecko | Firefox on the minimum tested PC, tested by the owner | Pending, through hosted pages |

## Playtests

Record the build, environment, content type (without identifying copyrighted works), what was
tested, observations, and decisions. Turn defects into issues and, where possible, regression
tests.

The owner may playtest with their own content. That content is never committed or attached to
an issue.

## Reporting

State the command, environment when relevant, result, and anything not run. Keep results that
support a decision or milestone in the related spec, spike report, or finding.
