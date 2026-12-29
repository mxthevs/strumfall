# SPEC-002: Production foundation

- **Status:** Implemented. Validated by the owner on 2026-12-29
- **Requirements:** FR-013, NFR-101, NFR-301 to NFR-306, NFR-308, NFR-401, NFR-601, NFR-603 to NFR-605. Most are covered only in part: see [scope](#scope)
- **Related ADRs:** Accepted: [0001](../../decisions/0001-typescript.md) to [0005](../../decisions/0005-component-boundaries.md), [0008](../../decisions/0008-test-tools.md),
  [0009](../../decisions/0009-biome.md), [0014](../../decisions/0014-local-storage.md) to [0016](../../decisions/0016-project-license.md), [0018](../../decisions/0018-shared-folder.md)
- **Approved:** 2026-12-27, by the owner (G7), with the recommendations D-1 to D-6 as they are

**The work may start.** The go decision for production
([M4](../../development/milestones.md#m4-feasibility-proven), G8) came on 2026-12-29.

## Objective

Every later feature needs a place for its code, a way to report what went wrong, a place to keep the player's data, and protections that keep their files private. This specification defines these once, so
that features do not each invent their own. For the player, the outcome is small but real: the game starts, explains failures, never loses one silently, and can delete everything it has saved.

It covers part of [M5](../../development/milestones.md#m5-production-foundation-ready), not all of it: the cleanup, audio, and rendering are separate.

## Scope

- The structure of `src/` and `tests/`, with the build and its checks
- Problems: from the place where they happen to a message for the player
- A log that cannot hold user content
- Saved data: the storage interface, a version in memory, updates, loss, and "Delete everything"
- The security headers and the WebRTC protections
- One plain page that shows messages, the log, and "Delete everything"

## Out of scope

| Topic | Waits for | How it fits in later |
| --- | --- | --- |
| Audio | [ADR-0010](../../decisions/0010-audio-playback.md) and SPK-018 | The folder `audio`, with its own problem codes and tests. `app` passes song time on as a number (ADR-0005) |
| Rendering | [ADR-0017](../../decisions/0017-rendering.md) and SPK-022 | The folder `rendering`, connected by `app` in the same way. No library for it is installed here |
| Library: import, songs, folders, and best scores | Their own specifications | Each adds its store through an [update](#saved-data), and its data to "Delete everything" |
| Settings that the player can change, and their screens | The features that they belong to | They use the storage interface of F-15 |
| Saving settings and scores to a file (ADR-0014) | The specification of settings or scores | Still required by the ADR |
| Service worker and offline play (ADR-0015, NFR-307) | Its own specification, before the first release | Still required by the ADR. The headers here already allow it |
| Protected storage (ADR-0014) | The library | It is requested after the first import |
| Our own measuring tool (ADR-0008) | The first part with a performance budget | Beside the tests |
| Choosing a host | The owner (G5) | It must send the headers of F-23 |
| Frame time limits | The minimum tested PC | They stay TBD in the [budgets](../../testing/performance-budgets.md) |

## Functional requirements

### Structure and checks

- **F-1:** The root package `strumfall` becomes the game, as the one package of ADR-0005. `src/` holds the folders of that ADR and `shared` ([ADR-0018](../../decisions/0018-shared-folder.md)). Beside them are only its `README.md` and the configuration of the checks. **A folder is created with its first real content.** This
  specification fills `app`, `storage`, and `ui`. The import rules cover all twelve from the start.
- **F-2:** `tests/` mirrors `src/`, one folder per domain. The name says where a test runs:

| Name | Runs in |
| --- | --- |
| `*.test.ts` | Node.js |
| `*.browser.test.ts`, `*.browser.test.tsx` | Chromium, with Vitest |
| `tests/smoke/*.spec.ts` | Playwright's Chromium and Firefox, with the real build |
| `tests/fixtures/` | Nowhere: synthetic content only ([rules](../../testing/test-fixtures.md)) |

- **F-3:** The checks refuse: a forbidden import, a circle of imports, Preact outside `ui`, a browser feature in a pure folder, a file outside the folders of ADR-0005 and ADR-0018, a timer in a pure folder other than `shared`, a wrong file name, a wrong type, a
  forgotten promise, wrong braces, and a wrong [case of a constant](../../development/code-quality.md#names-of-constants) inside a function.
- **F-4:** The production build consists of static files and follows the rules of [ADR-0002](../../decisions/0002-vite.md). It carries a text file with the licenses of all packages whose code it contains, and
  fails if one of them is not [accepted for players](../../licensing/policy.md#dependencies).
- **F-5:** `pnpm run verify` in the root includes all checks and tests of the game, through one more script. So [CI](../../development/automation.md#ci) runs them too.

### Problems

A **problem** is anything that keeps the game from doing what the player asked for, or that nobody expected.

- **F-6:** Every domain describes its problems with **codes of its own from a fixed list,** and hands them to `app`, as a result or through a function it was given. It never writes to the log or the page itself:
  `shared` is not for that, because problems belong to the game (ADR-0018).
- **F-7:** `app` turns each code into a message that says **what happened, what still works, and what the player can do.** A code without a message is a type error, so it cannot be forgotten.
- **F-8:** A message on the page may name a file or a song, because the player needs that to act (NFR-401). The name never reaches the log.
- **F-9:** **Nothing is lost.** Unexpected errors, forgotten failures of promises, and violations of the security policy are caught for the whole page, counted, and logged. The player sees that something went
  wrong and can reload or open the log. Code that a browser calls back, and every worker, must catch its own errors and pass them on: an error in a decoder's callback stayed invisible in
  [SPK-019](../../../prototypes/SPK-019-audio-variants/README.md).
- **F-10:** A problem that repeats is one message with a count. Messages stay until the player closes them or the problem is solved.
- **F-11:** If the game cannot start at all, the page still says so, without needing the game's own code.

### Log

- **F-12:** An entry holds the time since the page was opened, the part of the game, a code, and numbers with fixed names. **It has no field for text.** Anything that is not in the fixed lists is
  replaced by "unknown" while the game runs, so a mistake that gets past the type checks is harmless too.
- **F-13:** Never logged: names, paths, titles and other metadata, chart data, hashes of charts, and the text of an error from the browser, which may contain a path. Numbers count or measure the game's own work. They never
  describe a single note.
- **F-14:** The log lives in memory only and is gone when the page is closed. It keeps the newest 200 entries, and a count per code for the whole session. (200 is an assumption.) The player can read it, copy it, and
  save it to a file. The game never sends it. It also states the build, and the browser with its version.

### Saved data

- **F-15:** The rest of the game uses **one interface that never mentions IndexedDB.** In this version it reads, writes, and removes settings by name, and deletes everything. There are two versions of it: in the browser, and in memory for tests. The
  game also uses the second one when the browser refuses to save.
- **F-16:** A change counts as saved only when the browser has completed it, and only then does the game say so. If saving fails, the new value is used until the page is closed, and the player is told.
- **F-17:** Whoever reads a setting checks it. A value that is missing gives the default. One that cannot be understood gives the default too, is logged, and stays as it is until the player changes that setting.
- **F-18:** **Updates keep the data.** Saved data has a version number. A newer game converts it step by step, from any earlier version, completely or not at all. If that fails, the old data stays untouched, and the
  game runs without saving and says so.
- **F-19:** **Data from a newer game** is neither changed nor deleted. The game runs without saving and asks the player to reload.
- **F-20:** **An update that another page blocks:** older pages of the game let go of the data on their own and ask to be reloaded. If one does not within 2 seconds, the new page asks the player to close the others, and
  continues by itself once that has happened. (2 seconds is an assumption.)
- **F-21:** **Lost data is a normal case.** If the browser threw everything away, the game starts with defaults. It cannot tell this from a first visit, and does not claim to. If it happens while the game is open, the values in use
  stay, and the next change is saved again. This differs from F-22, where the player wanted the data gone.
- **F-22:** **"Delete everything"** asks once, says that it cannot be undone, and that the player's own files are not touched (NFR-308). Then it removes all data that the game has saved in this browser and returns to the defaults without a
  reload. Other open pages of the game **do not save their old values again,** and ask to be reloaded. If deleting fails, the game says that data is still there. Every later specification that saves something extends this function and its test.

### Privacy protections

- **F-23:** One file in the repository holds the headers of [ADR-0015](../../decisions/0015-serving-and-privacy.md). The test server sends them, and the later host will. The development server sends only the isolation headers,
  because the security policy would block its own scripts. So tests always use the real build.
- **F-24:** WebRTC is removed before any other code runs. A build that mentions it is refused.
- **F-25:** Every build is tested with all **seven ways** of sending data: `fetch`, `XMLHttpRequest`, `sendBeacon`, WebSocket, a picture, a form, and WebRTC.

## Non-functional requirements

- **N-1, privacy:** nothing leaves the browser. **Known gaps,** accepted in ADR-0015: opening another address with data in it, and WebRTC through an empty frame. Few dependencies and review protect against these.
- **N-2, console:** the production build writes nothing to the console itself, and suppresses the browser's own message for errors that nobody expected. The development server keeps those messages.
- **N-3, browsers:** the four targets of NFR-101. Playwright's browsers do not prove Safari or the installed Edge, Chrome, and Firefox.
- **N-4, performance:** no budget applies, because nothing here runs during play. The limits for frame times stay TBD.
- **N-5, packages:** only those of the Accepted ADRs, and the type definitions of Node.js, which are already used.

## User scenarios

1. **First visit.** The game starts. Nothing has been saved, and that is not reported as a problem.
2. **A private window** that does not allow saving. The game works and says that changes last until the page is closed.
3. **A new version,** while an old one is still open in another tab. The old one asks to be reloaded. The new one has all settings.
4. **Something unexpected.** The player sees a message, copies the log, and passes it on. It names the part and the code, and nothing about their songs.
5. **Leaving no trace.** The player chooses "Delete everything" and confirms. Nothing of the game's data is left.

## Acceptance criteria

**Structure**

- **AC-1:** Given the checks, when each kind of mistake in F-3 is made on purpose, including every import that ADR-0005 and ADR-0018 forbid, then each is reported for the expected reason. Without them, the checks pass.
- **AC-2:** Given a clean checkout, when `pnpm run verify` runs, then it includes at least one test each in Node.js, in Chromium, and with the real build in Chromium and Firefox, and it fails if any of them fails.
- **AC-3:** Given the build, then the license file names every package in it. Given a bundled package under a license that is not accepted, then the build fails.

**Problems and log**

- **AC-4:** Given every problem code, then a message exists with all three parts of F-7. A new code without one fails the type check.
- **AC-5:** Given an unexpected error, a rejected promise that nobody handles, and a violation of the policy, when each happens three times in the build, then the log shows each with the count 3, and the player sees one message for each kind.
- **AC-6:** Given that the game's script cannot be loaded, then the page says that the game did not start.
- **AC-7:** Given a **marker text** in a file name, a path, a title, chart data, a setting, and the messages of thrown errors, when these pass through every way into the log, also past the type checks, then the marker is in no form of the log (shown, copied, saved) and not
  in the console. **Given a log that is changed on purpose to take text, then this test fails.**
- **AC-8:** Given 1,000 problems, then the log holds the newest 200 and the right count per code. After a reload it is empty.

**Saved data**

- **AC-9:** Given the two versions of the storage, then the same tests pass for both: read, write, replace, remove, a value never written, and delete everything.
- **AC-10:** Given a saved setting, when the browser is restarted, then it is still there. Given a write that is refused, then "saved" is never shown, the value stays in use, and the player is told.
- **AC-11:** Given a database written by each earlier version, when the game opens it, then all values are there in the new form. Until a second version exists, a test version proves the mechanism with two steps.
- **AC-12:** Given a conversion that fails in its last step, then the old database is unchanged, and the game runs and says that it does not save.
- **AC-13:** Given data of a newer version, then it is unchanged afterwards, and the player is asked to reload.
- **AC-14:** Given an old page that is open, when a newer game starts, then the old one lets go and asks to be reloaded. Given one that does not let go, then a message appears within 3 seconds, and the new page continues without a
  reload once the old one is closed.
- **AC-15:** Given that the browser itself closes and throws away the database while the game is open, then the values in use stay, and the next change is saved.
- **AC-16:** Given a value of the wrong kind, then the default is used, the log has an entry without the value, and the saved value is unchanged.
- **AC-17:** Given saved data and a second open page, when "Delete everything" is confirmed, then IndexedDB, `localStorage`, `sessionStorage`, cookies, the Cache API, and the private file system of the site hold nothing, also after the second page tries to
  save. When it is cancelled, then nothing changes.
- **AC-18:** Given a browser that refuses to open a database, then the game starts and says that it does not save.

**Privacy**

- **AC-19:** Given the build and its headers, when all seven ways are tried, then nothing arrives at a second server or a UDP port. **Control:** without headers and game all seven arrive, and with the headers alone only WebRTC does.
- **AC-20:** Given each protection taken away on purpose (the removal of WebRTC, or a policy that allows other servers), then AC-19 fails. Given code that mentions WebRTC, then the build is refused.
- **AC-21:** Given the build in all target browsers, then it starts without an error or a violation of the policy, and the page is isolated.

## Edge cases

| Case | Behavior |
| --- | --- |
| The disk is full, or the browser's limit is reached | As a failed write (F-16) |
| The page is closed while a change is being saved | The change may be lost. The old value stays whole |
| Two pages change the same setting | The last change wins. The other page sees it after a reload |
| Deleting is interrupted, for example by closing the browser | The data is there or gone, never half. The game does not say "deleted" before it is done |
| Copying the log is refused | The text stays selectable, and saving to a file is still offered |
| A problem happens before the page can show messages | It is logged and shown as soon as the page can |
| An error while a message or the log is shown | Counted like any other. It must not cause an endless loop |
| Very many problems in a short time | Counts, not a growing list (F-10, F-14) |

## Dependencies

- **ADRs:** all that this needs are Accepted. ADR-0010 and ADR-0017 are **not** needed.
- **The go decision** (G8), and the [cleanup](../../development/roadmap.md#cleanup-before-production-code): code that is promoted moves, so there are never two copies.
- **Packages:** none beyond N-5.
- **The owner:** one round of manual checks at the end.

### What `feasibility/` could serve as a base

**Approved by the owner on 2026-12-29:** these files may be promoted, one part at a time, reviewed and to the [standard for production code](../../development/code-quality.md). Each one moves, so there are never two copies. Paths are below `feasibility/`.

| Files | For | What is missing or different |
| --- | --- | --- |
| `scripts/borders.mjs`, `checks.mjs`, `violations.mjs`, `copy.mjs`, and the configuration of TypeScript, Vite, Vitest, and Playwright | F-1 to F-3, F-5 | Written for a package below the root. The new test folders |
| `scripts/check-build.mjs` | F-4, F-24 | The licenses |
| `headers.json`, `scripts/serve.mjs`, `attempts.mjs`, `protections.mjs`, `src/app/no-direct-connections.ts` | F-23 to F-25 | `serve.mjs` also serves the audio check, which is not needed here |
| `src/storage/settings-store.ts` | F-15, F-16 | **No conversion between versions, no answer to a blocked or newer database, and no "Delete everything".** After another page has deleted the database, it opens a new one and saves again, which F-22 forbids |
| `src/app/report.ts`, `environment.ts`, `src/ui/report-panel.tsx` | F-12 to F-14 | Only counts, without time or numbers. Only types keep text out |
| The handlers of unexpected errors in `src/app/main.ts` | F-9, N-2 | They count, but tell the player nothing |

## Testing strategy

| Criterion | Test level or manual check |
| --- | --- |
| AC-1 | Automated: deliberate mistakes in a copy, on demand and with every change of the checks. The checks themselves run on every change |
| AC-2 | Automated in CI. The failing cases are tried once in a copy |
| AC-3 | Automated with the build, and the refused license in a copy |
| AC-4 | Type check, and unit test |
| AC-5, AC-6 | Smoke test |
| AC-7 | Unit test per way into the log, and smoke test of the whole page. The changed log in a copy, as in AC-1 |
| AC-8 | Unit test, and smoke test for the reload |
| AC-9 | Contract tests, in Node.js for the memory version and in Chromium for both |
| AC-10 | Browser test for the refused write. Smoke test with a restart. **Manual** once in Safari, which our tools cannot control |
| AC-11, AC-12, AC-13, AC-15, AC-16 | Browser test |
| AC-14, AC-17 | Smoke test with two pages. **Manual** once in Safari, for the same reason |
| AC-18 | Smoke test with the refusal imitated |
| AC-19 | Smoke test in every build. **Manual** in Safari, on the check page that judges itself |
| AC-20 | Automated in a copy, as in AC-1 |
| AC-21 | Smoke test. **Manual** in Safari, and in the installed Edge, Chrome, and Firefox: Playwright's browsers do not prove these, and our own tool does not exist yet |

The manual checks are done **in one round** at the end, on the typical PC and the MacBook. No user content is needed for any test.

## Open questions

### Decided by the owner

On 2026-12-27, with the approval of this specification:

| | Question | Decision | Why |
| --- | --- | --- | --- |
| D-1 | Which setting comes first? | **None.** The interface is tested with synthetic values, and the first feature brings the first real setting | A volume slider without sound would mislead |
| D-2 | Is data that the feasibility application saved taken over? | **No.** The game uses a database with another name | It holds a few values of the owner, and conversion code would stay forever |
| D-3 | Does the log need levels, such as warning and error? | **No** | Every entry has a code, which says more. Nobody filters 200 entries |
| D-4 | May the production build hide the browser's own error messages in the console? | **Yes,** as the feasibility application does | They may contain a path. The price: a developer needs the development server to see them |
| D-5 | 200 log entries, and 2 seconds for a blocked update? | **Yes, as first values** | Both are assumptions, and each is one number to change |
| D-6 | Do unit tests sit beside the source or in `tests/`? [tests/](../../../tests/README.md) left this open | **In `tests/`,** mirroring `src/` (F-2) | The feasibility application does it, and `src/` then holds only what is shipped |

On the same day, with the plan for this work: the log lives in memory only, only settings are stored at first, and saving to a file and the service worker are left out.

### Technical questions

| Question | Blocks | Who |
| --- | --- | --- |
| Does Vite's [license file](https://github.com/vitejs/vite/blob/main/docs/config/build-options.md#buildlicense) also name Vite's own helper code in the build? Its documentation does not say. ADR-0002 asks for this check | Nothing. If not, our script adds it (AC-3) | **Answered on 2026-12-29: no.** Vite 8.4.6 lists only Preact, although the build holds Vite's code for loading modules. `scripts/write-licenses.mjs` adds Vite's license |
| Can every target browser list the databases and files that a site has saved, so that AC-17 can look for leftovers? | Nothing. Where it cannot, the test looks for the names that the game uses | Agent |

## Implementation plan

Approved by the owner on 2026-12-29, with the decisions in the [record of M5](../../development/milestones.md#m5-production-foundation-ready).

### Increments

Each one ends with `pnpm run verify`, a commit, and a push of the work branch. The [cleanup of the spikes](../../development/roadmap.md#cleanup-before-production-code)
came first, and the tag `feasibility-final` marks the whole feasibility application before the first move.

| | Increment | Criteria |
| --- | --- | --- |
| 1 | The root package becomes the game: a minimal page, the checks, the test setup, and CI | AC-1, AC-2 |
| 2 | The build with its licenses, the headers, the removal of WebRTC, and the seven ways | AC-3, AC-19, AC-20 |
| 3 | The log | AC-7, AC-8 |
| 4 | Problems, messages, and a start that fails | AC-4, AC-5, AC-6 |
| 5 | Saved data in the browser and in memory, and failures to save | AC-9, AC-10, AC-15, AC-16, AC-18 |
| 6 | Conversion between versions, and other open pages | AC-11 to AC-14 |
| 7 | "Delete everything", the final review, and the round of manual checks | AC-17, AC-21 |

### What happens to the approved files

Until nothing uses them any more, the old versions of rewritten files stay in `feasibility/`, because the application there keeps running. The tools exist once, in the root, and the
application there uses them.

| Part | Outcome | Reason | Tests that protect its behavior |
| --- | --- | --- | --- |
| `headers.json` | Move | It is data, and complete | The seven ways |
| `scripts/attempts.mjs` | Move | One responsibility, and it runs in Safari as it is | It is the test. Its control without headers shows that it notices |
| `src/app/no-direct-connections.ts` | Move | Does one thing | The seven ways, and `protections.mjs` |
| `scripts/borders.mjs`, `checks.mjs` | Refactor, then move | They know only one package, and lack `shared` | `violations.mjs` |
| `scripts/violations.mjs` | Refactor, then move | Lacks `shared`, timers, and the case of constants | It is the proof |
| `scripts/copy.mjs` | Refactor, then move | Its list of files must be kept by hand | `violations.mjs` and `protections.mjs` |
| `scripts/check-build.mjs` | Refactor, then move | Lacks the licenses, and knows only one folder | `protections.mjs` |
| `scripts/serve.mjs` | Refactor, then move | One function does everything, and it knows the audio check | Every smoke test of both applications |
| `scripts/protections.mjs` | Refactor, then move | Knows the old paths | It is the proof |
| Configuration of TypeScript, Vite, Vitest, and Playwright | Refactor, then move | Holds parts for Three.js and for devices, which the game does not have yet | Both builds and all tests |
| `src/ui/report-panel.tsx` | Refactor, then move | The behavior is right. Its names and texts speak of a report | Its browser test |
| `src/storage/settings-store.ts` | Rewrite | No conversion, no answer to other pages, and no "Delete everything". Those decide the structure | The contract tests serve as a reference |
| `src/app/report.ts` | Rewrite | Counts only, and only types keep text out | None: F-12 asks for something else |
| The error handlers in `src/app/main.ts` | Rewrite | They tell the player nothing | The smoke test that counts errors serves as a reference |
| `src/app/environment.ts` | Leave out | The log needs only the build and the browser. The measurements served the feasibility decision | None |

### State

**On 2026-12-29:** all increments are built, and the owner did the manual checks in Safari 26.2 and validated the result.

| Criteria | Evidence |
| --- | --- |
| AC-1 | `pnpm run prove`: 135 of 135 mistakes are noticed for the expected reason, and the checks pass without them |
| AC-2 | `pnpm run verify` runs tests in Node.js, in Chromium, and with the build in Chromium and Firefox. A failing test of each kind, tried once in a copy, made its part fail |
| AC-3 | `tests/smoke/start.spec.ts`, and `pnpm run prove` for the refused license |
| AC-4 | `tests/app/problems.test.ts`, and `pnpm run prove` for the code without a message |
| AC-5, AC-6 | `tests/smoke/problems.spec.ts` |
| AC-7 | `tests/app/log.test.ts`, `tests/smoke/problems.spec.ts`, and `pnpm run prove` for the log that takes text |
| AC-8 | `tests/app/log.test.ts`, `tests/smoke/problems.spec.ts` |
| AC-9 | `tests/storage/` |
| AC-10, AC-14, AC-17 | `tests/storage/in-browser.browser.test.ts`, `tests/smoke/saved-data.spec.ts`. Safari: see below |
| AC-11, AC-12 | `tests/storage/in-browser.browser.test.ts` |
| AC-13 | `tests/storage/in-browser.browser.test.ts`, `tests/smoke/saved-data.spec.ts` |
| AC-15, AC-16 | `tests/storage/in-browser.browser.test.ts`, `tests/app/kept-settings.test.ts`. No page can make a browser throw its data away, so the test does the same steps itself |
| AC-18 | `tests/storage/in-browser.browser.test.ts`, `tests/smoke/saved-data.spec.ts` |
| AC-19 | `tests/smoke/privacy.spec.ts`. Safari: see below |
| AC-20 | `pnpm run prove` |
| AC-21 | `tests/smoke/start.spec.ts`. **Verified** once in the installed Edge 159, Chrome 159, and Firefox 162 on Windows, controlled from WSL2: it starts without a message, isolated, saves, takes over newer data, deletes it, and lets nothing out. Safari: see below |

**Checks by the owner in Safari 26.2** on the MacBook, on 2026-12-29, with build `ce6a8a9`:

| Check | Result |
| --- | --- |
| The game starts without a message about a problem (AC-21) | Passed |
| Nothing arrives from the seven ways of sending data (AC-19) | Passed. The log counted six violations of the policy, one for each way except WebRTC, which the game removes |
| A saved value is there after closing and opening Safari (AC-10) | Passed |
| An old page asks to be reloaded when newer data is opened (AC-14) | Passed |
| "Delete everything" leaves no value (AC-17) | Passed for the value on the page. The other kinds of storage were not inspected in Safari |

A page that does not let go (the second half of AC-14) was not part of this round, so in Safari it is untested.

**Found by the owner in that round:** the message about newer data offered only a reload. If the server has no newer version, the message comes back each time, and the player does not learn what else to do. It now names
"Delete everything" as the way to begin again with the version that is there. F-19 stays as it is.

**Repeated runs** on the typical PC: 15 runs of the tests with Vitest, and 12 of each smoke test about problems and saved data in both browsers. None failed.

### Differences from the text above

- **The check page** in `tests/pages/` is one more kind of file than F-2 names.
- **A message that names a file or song** (F-8) has no use yet. The library brings the first one.
- **The approved tools moved first and were refactored after that,** in two commits, because both applications had to keep working in between.

### Risks

- **An old copy of the page.** A reload brings the newer version only if the browser asks the server again. Whoever chooses the host must check that it does so for `index.html`.
- **Two applications share the tools.** A change for the game can break the feasibility application, so `verify` runs both. That makes it slower.
- **No real setting exists yet** (D-1), so the page of the game cannot show that something was saved. A check page, which is never part of the game's build, does it with synthetic values. It also serves the manual checks in Safari.

## Change log

| Date | Change | Approval |
| --- | --- | --- |
| 2026-12-27 | First version | Approved by the owner on 2026-12-27 |
| 2026-12-28 | F-1, F-3, and AC-1 include the folder `shared`. F-1 also allows the configuration of the checks, such as `src/biome.json` | With ADR-0018, by the owner on 2026-12-28 |
| 2026-12-28 | F-3 includes the case of constants inside functions | The owner asked for the rule on 2026-12-28 |
| 2026-12-29 | Implemented. The message about newer data names a second way out | Validated by the owner on 2026-12-29 |
