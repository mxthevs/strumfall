# SPEC-004: Initial rendering subsystem

- **Status:** In progress
- **Requirements:** NFR-101, NFR-201, NFR-202, NFR-305, NFR-401, NFR-605, NFR-606. NFR-507 in part: see [out of scope](#out-of-scope)
- **Related ADRs:** Accepted: [0005](../../decisions/0005-component-boundaries.md), [0015](../../decisions/0015-serving-and-privacy.md), [0017](../../decisions/0017-rendering.md), [0018](../../decisions/0018-shared-folder.md)
- **Approved:** 2026-12-29, by the owner (G7), with the recommendations D-1 to D-5 as they are. The branch `phase-5-foundation` may be pushed after each increment

## Objective

The game must draw smoothly on computers of very different speed, at the sharpest picture that each of them can keep up with. This specification brings the part that makes this possible to `src/rendering`: it opens the picture, chooses its
resolution, prepares everything before a song, lowers the resolution when frames are missed, and says so when the browser stops drawing.

**What is drawn is not part of it.** The notes get a new design first ([roadmap](../../development/roadmap.md#note-design-before-the-highway)), so the highway of the feasibility application stays where it is and is drawn through this
subsystem (D-1). [SPEC-001](SPEC-001-feasibility-application.md#picture) proved the behavior on three computers, so this is not a new design.

It is the last part of [M5](../../development/milestones.md#m5-production-foundation-ready). The player does not see anything new yet.

## Scope

- One picture, drawn with Three.js on WebGL 2, in 16:9
- Choosing its resolution, lowering it during a song, and keeping a step that the player fixed
- Preparing everything that a song shows, before it starts
- A picture that the browser takes away, or never gives
- The steps after the scene: smooth edges, glow, and the colors of the screen
- Problem codes, with their messages and log entries, by the rules of [SPEC-002](SPEC-002-production-foundation.md#problems)
- A check page with a synthetic scene, which is never part of the game

## Out of scope

| Topic | Belongs to | How it fits in later |
| --- | --- | --- |
| Notes, neck, frets, sustains, flames, and stage | The specification of the highway, after the owner has chosen the notes | They are one scene, handed over as F-1 describes |
| The catalog page and the versions of the notes | The [design of the notes](../../development/roadmap.md#note-design-before-the-highway), the next work after this | It draws its versions through this subsystem, so their measured cost is the one in the game |
| Levels of graphics quality (NFR-507) | The specification of the highway (D-2) | Each level says which effects are drawn |
| The setting for the resolution, and its control | The first screen with settings | It hands over "automatic" or a step |
| Saving the chosen resolution | Whoever starts songs | It gets the values of F-7 and keeps them with [`storage`](SPEC-002-production-foundation.md) |
| Score, multiplier, rock meter, and star power | Gameplay display | ADR-0017 allows both ways: in the scene, or on a canvas of their own |
| The plain view for calibration | The specification of the calibration | It needs no WebGL and does not use this |
| Pausing the song | `app` | It gets the code of F-12 and pauses |

## Functional requirements

### Drawing

- **F-1:** The picture draws **a scene that it is given.** A scene brings what is visible, a moment that shows everything at once (F-8), and a way to forget what is still moving from an earlier try. The picture knows nothing about notes.
- **F-2:** The picture has the shape 16:9 and is drawn at one of these heights: **540, 720, 900, 1080, 1260, or 1440 lines,** never larger than its place on the screen. If the place is smaller than the lowest step, the lowest one is used.
- **F-3:** Only the scene is multisampled, not the later steps (ADR-0017).

### Resolution

- **F-4:** With "automatic", a short measurement at full speed before a song chooses the largest step that needs **at most 75% of a frame at 60 FPS** (12.5 ms). The player does not see what is drawn for it.
- **F-5:** During a song, the resolution goes **down by one step after repeated missed frames:** at least 3 late frames in a second, in two seconds in a row. A frame is late if it takes longer than one and a half frames, at 60 FPS or at the rate of a
  slower display. It never goes up during a song. The picture changes its size and is drawn in the same frame, so it does not blink.
- **F-6:** A step that the player fixed is never changed by the game.
- **F-7:** The subsystem hands back what is worth keeping: the measured step, with the width of the place for which it was measured. With the same width, the next song does not measure again. With another width, it does.
  **A step that was lowered during a song counts until the page is closed. The next visit measures again** (D-3).

### Preparing

- **F-8:** Before a song, everything that it can show is drawn once, at the resolution that will be used. The first frame of the song then needs no preparation.
- **F-9:** When a paused song goes on, its last picture stays in sight, also if the resolution changes.
- **F-10:** The time of a pause is never counted as a missed frame.

### Problems

- **F-11:** `rendering` has these codes. Each gets a message in `app`:

| Code | What the player can do |
| --- | --- |
| The browser cannot draw the picture, because WebGL 2 is missing or refused | Try again, because a graphics driver that just started again can refuse for a moment. Then close the whole browser and open it again, because Firefox can refuse until then. Otherwise, turn on graphics acceleration in the browser, update it, or use another browser |
| The browser took the picture away, for example because the graphics driver started again | Go on. The picture is built again |
| The resolution was lowered (D-4) | Close other programs. The next visit measures again |
| Frames are missed even at the lowest step | Check graphics acceleration, and close other programs |

- **F-12:** After the picture was taken away, nothing is drawn any more, and no error follows. Going on builds a new picture with the same scene, resolution, and place in the song.
- **F-13:** The log gets the code and, for a lowered resolution, both steps. It never gets the name of the graphics chip.

## Non-functional requirements

- **N-1, frames:** the limits that the owner approved for the feasibility application become those of the game (D-5). They are measured in a visible window:

| What | Limit |
| --- | --- |
| Frame rate over a song | At least 60 FPS, where 59.5 counts as 60 |
| Frame times | 99% below 25 ms, after the last change of resolution |
| Frames longer than 25 ms | At most 6 in a minute, after the last change of resolution |
| First two seconds of a song | No gap above 50 ms |

- **N-2, own cost:** the subsystem makes no new objects in a frame that stay in memory, because collecting them can cost frames (NFR-202).
- **N-3, borders:** only `rendering` imports Three.js, and choosing the resolution can be tested in Node.js (ADR-0005, ADR-0017).
- **N-4, size:** Three.js is loaded only by pages that draw a picture. The game as it is today does not contain it.
- **N-5, privacy:** nothing is loaded from outside, and the policy of ADR-0015 is not violated.

## User scenarios

1. A player starts the first song on a laptop. The game measures for a moment and chooses 1080 lines. The song begins without a stutter.
2. In the third song the laptop is warm, and frames are missed. The picture gets softer once, without a blink, and the song goes on smoothly.
3. The graphics driver starts again in the middle of a song. The song pauses and says why. The player goes on, and the picture is back.
4. A browser has graphics acceleration turned off. The player is told how to turn it on.

Until the highway exists, only the check page and the feasibility application show these.

## Acceptance criteria

- **AC-1:** Given places of different width, then the chosen step is never larger than the place, and there is always one. Given simulated times for each step, then the largest one within 12.5 ms is chosen, and one that turns out slower than expected is not kept.
- **AC-2:** Given late frames as in F-5, then the resolution goes down by exactly one step, and again after the next two slow seconds, but never up. Given fewer late frames, or one long pause, then it stays. Given a display with 50 Hz, then its usual frames are not late.
- **AC-3:** Given a change of resolution, then no empty picture is shown between two frames.
- **AC-4:** Given a fixed step, then it stays, whatever is missed, and nothing is measured.
- **AC-5:** Given a second song at the same width, then nothing is measured. Given another width, then it is. Given a step that was lowered during a song, then the next song keeps it, and a new visit measures again.
- **AC-6:** Given a scene that was prepared, when its first frame is drawn, then no shader is built and no texture is sent to the graphics chip any more.
- **AC-7:** Given a paused song, when it goes on at the same or at another step, then its last picture is seen until the first new frame.
- **AC-8:** Given a browser without WebGL 2, then the code of F-11 is reported, and no error reaches the page.
- **AC-9:** Given a picture that is taken away during drawing, then it is reported once, nothing is drawn any more, and a new picture shows the same scene.
- **AC-10:** Given missed frames at the lowest step, then the last code of F-11 is reported once in a song.
- **AC-11:** Given 20 pictures opened and closed one after the other, then no WebGL context and no animation is left running.
- **AC-12:** Given the check page in the real build with the headers of ADR-0015, then the synthetic scene is drawn without a violation of the policy, and nothing arrives outside.
- **AC-13:** Given each problem of F-11, then it has a message with what happened, what still works, and what to do, and its log entry holds only the code and the steps.
- **AC-14:** Given the move is done, then no code of this subsystem exists twice, the whole-game tests of the feasibility application pass with `src/rendering`, and the built game contains no Three.js.
- **AC-15:** Given the whole feasibility application with a dense synthetic song, before and after the move, then N-1 holds on the typical PC in Edge and Firefox, and on the MacBook in Safari and Chrome.

## Edge cases

| Case | Behavior |
| --- | --- |
| The window changes its size during a song | The picture is scaled, and the resolution stays until the next song |
| The page is hidden while it measures | Hidden pages can be slowed down. The song starts, but the result is not kept |
| A song is ended while its picture is prepared | Preparing stops, and nothing is left behind |
| Two songs are started quickly one after the other | They are prepared one after the other, because they would measure each other |
| A display faster than 60 Hz | The picture follows it, but only falling below 60 FPS lowers the resolution |
| The picture is taken away while it is prepared | The same code as during a song |
| The picture is taken away again and again | One message with a count (SPEC-002, F-10) |
| WebGL 2 without a graphics chip, drawn by the processor | The lowest step is used, and F-11 tells the player if that is not enough |
| A scene that fails while it is drawn | An unexpected error, handled by the page (SPEC-002, F-9) |

## Dependencies

- [SPEC-002](SPEC-002-production-foundation.md) for problems, the log, check pages, and the tools.
- **Three.js 0.188.0 becomes a dependency of the root package,** with the version that the feasibility application already uses. ADR-0017 approved it as a dependency shipped to players. Its types come from our own
  description, `types/three.d.ts`, and not from a package.
- No new package besides it, and no textures, models, or other artwork.

## Testing strategy

| Criterion | Test level or manual check |
| --- | --- |
| AC-1, AC-2 | Node.js, with made-up times |
| AC-3 to AC-7 | Chromium with Vitest, on a real canvas and with made-up times of frames |
| AC-8, AC-9, AC-10 | Chromium with Vitest. AC-9 also as a smoke test with the check page |
| AC-11 | Chromium with Vitest |
| AC-12 | Smoke test in Chromium and Firefox |
| AC-13 | Node.js for messages and log |
| AC-14 | `pnpm run verify`, a search for each moved name, and a check of the built files |
| AC-15 | Agent on the typical PC, in the installed Edge and Firefox. **Manual on the MacBook,** because no automation here reaches it |

- **Speed is never judged in CI.** It has no graphics chip, so its frames say nothing about a player's computer.
- **The manual check is one page in two browsers.** It is part of the [round for all of M5](../../development/milestones.md#manual-checks-saved-for-later).
- **The minimum tested PC is not part of it.** It kept 60 FPS at 1080 lines with this code (SPEC-001). It is needed again only if the typical PC or the MacBook get worse.

## Open questions

### Decided by the owner

On 2026-12-29, with the approval of this specification:

| | Question | Decision | Why |
| --- | --- | --- | --- |
| D-1 | How much moves to `src/` now? | **Only the base described here.** The highway stays in the feasibility application until the notes are designed | The notes will change, so moving and refactoring about 1,000 lines of the highway now would partly be wasted. The price: production has no highway until its own specification. Alternative: move the highway as it is, and change it later |
| D-2 | Are the levels of graphics quality part of this? | **No, they come with the highway** | A level is a list of effects, and the effects of the new notes are not known. ADR-0017 leaves the list to a specification. The resolution already protects the frame rate |
| D-3 | How long does a resolution count that was lowered during a song? | **Until the page is closed.** The next visit measures again | Today one slow moment lowers it until the window gets another width or you choose "Automatic" again, as your playtest showed. The price: a computer that always gets too warm starts each visit too sharp, and goes down again after about two slow seconds |
| D-4 | Is the player told that the resolution was lowered? | **Yes, with one message after the song** | Otherwise a softer picture has no explanation. Alternative: only a log entry, which needs an exception from the rule that every code has a message |
| D-5 | Do the limits for frames of the feasibility application apply to the game? | **Yes, unchanged** | You approved them on 2026-12-28 for that application only. All three computers met them |

### Technical questions

| Question | Blocks | Who |
| --- | --- | --- |
| Do Three.js in the root and in `feasibility/` end up as one copy in the feasibility build? Two copies would not work together | The move. Checked in the first increment | Agent |
| What caused gaps of up to 84 ms at a change of resolution in SPK-022? | Nothing. They were shorter in later tests, and the owner saw no blink | Agent, if a check shows it again |

## Implementation plan

Approved together with the specification: the evaluation that the [quality standard](../../development/code-quality.md#bringing-existing-code-to-src) asks for. Paths are below `feasibility/`.

| Part | Outcome | Reason | Tests that protect its behavior |
| --- | --- | --- | --- |
| `src/rendering/resolution.ts` | Refactor a little, then move | Pure and tested. A lowest step that is too slow is not noticed yet (F-11) | `resolution.test.ts` |
| `src/rendering/picture.ts` | Refactor, then move | The behavior is right, but it builds the highway itself (F-1), and one function measures, prepares, and draws | `picture.browser.test.ts` |
| `src/rendering/highway/highway.ts` | Split. The renderer and the steps after the scene move, and camera, light, and everything visible stay | One function holds both | `picture.browser.test.ts`, and pictures before and after |
| The steps in `src/settings/preferences.ts` | Move to `src/settings` | Both the setting and `rendering` need them (ADR-0005) | `resolution.test.ts` |
| `src/rendering/frame-times.ts` | Move to `tests/` | It judges N-1 for checks and the report, and the game does not need it, like `clock-error.ts` in SPEC-003 | `frame-times.test.ts` |
| `src/app/resolution-memory.ts` | Stays, and follows D-3 | Saving belongs to whoever starts songs | A new test for D-3 |
| `types/three.d.ts` | Move to the root, where both applications use it | Both need it, and two descriptions could drift apart | The type check of both |
| `rehearsal.ts`, `highway-state.ts`, `plain-view.ts`, and the other files of `highway/` | Stay | See [out of scope](#out-of-scope) | Unchanged |

`src/audio` and this subsystem both need the median of a list, so it becomes the first file of `src/shared` ([ADR-0018](../../decisions/0018-shared-folder.md)).

Order: measure N-1 with the code as it is; Three.js in the root; resolution and median; the split and the picture; problems, messages, and log; the check page; and the same measurement again. Each step is one or more commits, with `verify` green.

### Risks

- **The split can change the look without a failing test.** So pictures of the same moment are compared before and after, on the same computer.
- **Software drawing hides mistakes of real graphics chips.** So the check page also runs in the installed Edge and Firefox.

## Results

**Verified** on 2026-12-29 on the typical PC, in the installed Edge 159 and Firefox 162, in hidden windows of 1920 by 1080. The frame rates of a hidden window are not a measurement for N-1, so the visible windows are part of the
[manual round](../../development/milestones.md#manual-checks-saved-for-later).

**The move changed nothing that can be seen or measured** (AC-15). The same dense song of 20 seconds, with the code before (`ff7e813`) and after (`2f787f6`), one after the other:

| | Edge before | Edge after | Firefox before | Firefox after |
| --- | --- | --- | --- | --- |
| Frames per second | 87.1 | 87.4 | 87.0 | 87.0 |
| 99% of frames below | 20.63 ms | 20.63 ms | 20.65 ms | 20.65 ms |
| Frames above 25 ms after the start, longest gap in the first two seconds | None, 20.6 ms | None, 20.6 ms | None, 20.6 ms | None, 21.0 ms |
| Work of the game in a frame: median, 99% below | 0.45, 0.85 ms | 0.45, 0.75 ms | 1.25, 1.85 ms | 1.25, 1.95 ms |

- **Six pictures of the highway,** at 540 and 720 lines, were the same in every pixel before and after the highway was split from its base.
- **With 30 ms of extra work in every frame,** the resolution went from 1080 to 540 lines in three steps in both browsers, as before.
- **Not explained:** an hour earlier, the old code reached 177 frames per second in the same hidden windows. Old and new code dropped to 87 alike, so the code is not the reason. The display ran at 179 Hz.
- **The check page** passes in both browsers: missed frames, a lost picture, and every problem.

**Found and fixed on the way,** with a regression test: a paused song that went on in a window of another size measured again. That hid the picture and could make it sharper in the middle of a song. The feasibility application did the same.

**Unstable tests on GitHub, and what they showed.** With the picture tests, 3 of 7 whole runs failed. The first correction (`ef95346`) was wrong, although 60 repeated runs of single tests passed with it: they did not have the load of the
whole check. Since then, the whole part of the game is repeated on ten computers ([how](../../development/automation.md#ci)). It showed five causes:

- **Firefox now and then refuses the first new picture right after a loss** ("Exhausted GL driver options"), and accepts the next one 100 ms later. The check page now opens it again and says how often it had to. The game's message about a refused picture begins with "Try again".
- **Firefox can refuse WebGL 2 until it is closed,** if its examination of the graphics at the start fails or takes more than about 4 s. **Verified** in a copy of Firefox 162 whose examination was made to fail, crash, or wait. The tests now set `webgl.force-enabled`,
  with which it drew in every one of these cases. For a player, only closing the browser and opening it again helps, so the message says that too (owner, 2026-12-29).
- **A picture test drew nine whole frames without a graphics chip,** which took more than 15 s on a busy computer. It now draws only the two around the change.
- **The tests of the sound play in real time,** and ran beside the new ones that draw. The sound itself then stopped for moments. They now run alone.
- **The position check of [SPEC-003](SPEC-003-audio-subsystem.md) could take an output of another rate** after an unplanned pause, and then judged right sounds by the wrong rate. The game was right.

With all corrections (`2c53578`), the whole part of the game passed on GitHub in 30 of 30 runs, three times on ten computers. Before the last one, the tests of the sound had passed alone in 29 of 29.

**Also changed:** a shader that cannot be built is now an unexpected error with a message. Three.js would only have written it to the console.

**Open:** the visible windows, Safari and Chrome on the MacBook.

## Change log

| Date | Change | Approval |
| --- | --- | --- |
| 2026-12-29 | First version | Approved by the owner on 2026-12-29 |
