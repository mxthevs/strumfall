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

## Repeatable tests

A test gives the same result on every run, on every computer, alone or beside others. Whatever could change its result is set by the test,
not left to the environment:

| The result could depend on | So the test |
| --- | --- |
| **The order of files.** It differs between disks | Passes the files in a fixed order, and tries more than one order if the code could care. Sorts a listing before comparing it |
| **Time and speed** | Uses a clock that it controls, below the browser level if possible. With a real clock, it checks a range with a reason, never an exact moment |
| **A text or state that goes away by itself** | Arranges input so that the state stays, and waits for that. If the passing state is itself the subject, it is recorded or watched inside the page in every frame, because `expect` of Playwright looks only now and then |
| **Something that finishes later,** such as saving | Waits for a visible sign that it is finished before it goes on, reloads, or closes |
| **Data of another test or an earlier run** | Creates its own folder, port, and browser profile, and removes them. Passes alone and in any order |
| **Randomness, date, language, or time zone** | Sets a fixed value |
| **What the computer offers,** such as sound or cores | Imitates it, or is skipped with the reason. A skipped test has not passed |

A fixed waiting time is right only to show that something does **not** happen, or when nothing on the page tells that it did. A comment then says why.

**Before committing** a test that touches one of these, run it repeatedly, also with other tests beside it and with changed starting
moments, for example with `--repeat-each` of Playwright. No number of runs proves that a test is stable, so remove the cause first.

**When a test fails only sometimes,** record what really happened, reproduce it, and then correct the cause. Examples from this project:

- The product was wrong: the sample rate of a song depended on the order of its files (SPEC-001, F-11).
- The test was wrong: it waited for a text that is shown for half a second. In 2 of 80 runs, the page had shown it and the test had missed it.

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
| Blink | Chrome on the minimum tested PC, tested by the owner | Works, through hosted pages |
| Gecko | Firefox on the minimum tested PC, tested by the owner | Works, through hosted pages that need no import map |

## Playtests

Record the build, environment, content type (without identifying copyrighted works), what was
tested, observations, and decisions. Turn defects into issues and, where possible, regression
tests.

The owner may playtest with their own content. That content is never committed or attached to
an issue.

## Reporting

State the command, environment when relevant, result, and anything not run. Keep results that
support a decision or milestone in the related spec, spike report, or finding.
