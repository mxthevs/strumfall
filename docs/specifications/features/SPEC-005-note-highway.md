# SPEC-005: Note highway

- **Status:** In progress
- **Requirements:** FR-009, NFR-201, NFR-202, NFR-501, NFR-502, NFR-503, NFR-506, NFR-605, NFR-606. In part: FR-033, NFR-403, NFR-507, NFR-508 (see [out of scope](#out-of-scope))
- **Related ADRs:** Accepted: [0005](../../decisions/0005-component-boundaries.md), [0006](../../decisions/0006-chart-model.md), [0017](../../decisions/0017-rendering.md)
- **Approved:** 2026-12-30, by the owner (G7), with the recommendations D-1 to D-5 as they are. It is an early start of Phase 6, limited to this specification. The branch `phase-5-foundation` may be pushed after each increment

## Objective

The player must see at a glance which note comes next, on which fret, and how to play it, also in the fastest parts and with every effect active. This specification brings the highway of the main preset to `src/rendering`, with the
[notes that the owner chose](../../vision/visual-direction.md#the-chosen-notes) on 2026-12-30.

Neck, frets, sustains, flames, and stage already exist in the feasibility application, where the owner found them easy to read ([SPEC-001](SPEC-001-feasibility-application.md)). They keep their look. New are the notes, the graphics levels,
reduced motion, and the mirrored lanes.

The game cannot open songs yet, so **the player does not see the highway until the library and the gameplay have their own specifications.** Until then, a check page and the feasibility application show it.

## Scope

- The main preset: neck, strings, rails, strikeline, lines of beats and bars, frets, notes, open notes, sustains, flames, sparks, and stage
- What of a song is visible at one moment, calculated without a browser
- Levels of graphics quality (D-2)
- The picture with reduced motion (D-3)
- Mirrored lanes for Lefty Flip (D-4)
- The part of the chart model that the highway reads
- The catalog of notes as a check page, which is never part of the game

## Out of scope

| Topic | Belongs to | How it fits in later |
| --- | --- | --- |
| The rectangular preset (NFR-508) | Its own specification, after its notes were designed in the same way | It draws the same state (F-1) with other parts. No structure is built for it now |
| Score, streak, multiplier, rock meter, star power tubes, countdown, solos, lyrics | Gameplay display | The rails stay free for the tubes, and the place right of the neck stays empty |
| The whammy bar's two strands, and what active star power changes | Gameplay mechanics | They need the whammy bar and star power, which nothing in production knows yet |
| Controls for graphics quality, reduced motion, and Lefty Flip | The first screen with settings | The highway gets their values from `app` |
| The mirrored fret keys of Lefty Flip | Input | The highway only gets "mirrored" and which frets are held |
| Other patterns of the neck, and themes (NFR-505) | Visual customization, step 10 of the [roadmap](../../development/roadmap.md) | One pattern and one theme exist now |
| Reading charts, and judging hits | Chart formats, and hit detection | They fill the values of F-1 |
| The plain view for calibration | Calibration | It stays in the feasibility application |

## Functional requirements

### What is shown

- **F-1:** The highway draws one moment of a song from plain values: the time of the song, notes with their kind and length, which of them belong to a star power phrase, beats, held frets, what was judged and when, and where a pause was. It
  decides nothing about hits.
- **F-2:** A note is at the strikeline exactly at its time. Frets, strikeline, notes, and lines share one origin, so they cannot drift apart.
- **F-3:** Notes move at a steady speed that does not depend on the tempo: **13 lanes in a second,** so a note is in sight for about 2.6 seconds, as in the feasibility application (D-5).
- **F-4:** Every fret of a chord is drawn. A sustain reaches from its note to its end.
- **F-5:** A hit note leaves at once. A missed one stays, in gray and without any light of its own, until it is past the player.
- **F-6:** A sustain that is played begins at the strikeline, gets shorter, and burns while its fret is down. A missed one turns gray.
- **F-7:** After a pause, notes that were hit before it come back in gray, those that were missed stay away, and a sustain keeps its rest. They set off no effects again.

### Notes

- **F-8:** The kinds look as chosen. Each can be told from the others by its shape, not only by color or movement:

| Kind | Usual | In a star power phrase |
| --- | --- | --- |
| Strum | White edge, full color, black ring, silver cap | A star with the same middle and a blue outline |
| HOPO | No black ring, and a larger, shining white cap | The same middle in the star |
| Tap | A colored edge around a clear middle, with the black ring and the cap | A thin colored outline of the star around a clear middle, with the same ring and cap |
| Open note | A purple bar on a white base. A black line if it needs a strum, otherwise a bright one, or a dark one for a tap | The base turns blue, and blue and purple flow through the bar |

- **F-9:** Two reflections run around notes. Stars turn clockwise, seen from above, once in four seconds.
- **F-10:** **No light of a note reaches beyond its outline,** except the narrow blue edge of a star. An open HOPO keeps the glow of its bright line, as today.
- **F-11:** Notes are always drawn over sustains, lines, and the pattern of the neck.

### Reaction to the player

- **F-12:** A held fret rises and lights up. A hit raises flames and sparks on its frets. An open note lifts all frets a little less, turns their centers yellow, and raises purple flames over all lanes.
- **F-13:** Effects follow the time of the song. They stand still while it is paused.

### Choices

They can change between two songs, and never during one.

- **F-14:** **Graphics quality** has three levels (D-2). Notes look the same in all of them, except for the smoothness of their edges and the glow of open HOPOs:

| | High | Medium | Low |
| --- | --- | --- | --- |
| Multisampling of the scene | Yes | No | No |
| Glow of the picture | Yes | Yes | No |
| Stage | Moving lights and crowd | The same | A still, dark background |
| Smoothing of the finished picture, flames, sparks, sustains, neck, frets | Yes | Yes | Yes |

- **F-15:** The game never changes the level by itself. Only the resolution adapts ([SPEC-004](SPEC-004-rendering-subsystem.md#resolution)). With another level, it is measured again before the next song.
- **F-16:** With **reduced motion** (D-3), reflections, stars, the flow in open notes, crowd, and lights of the stage stand still. There are no sparks, and a hit shows a steady light that fades instead of a flickering flame. Notes, lines, and
  the neck still move, because playing needs it.
- **F-17:** **Mirrored lanes** place green on the right and orange on the left, for everything on the neck: notes, sustains, frets, flames, and sparks. Colors, times, and the direction of stars stay the same.

## Non-functional requirements

- **N-1, frames:** the limits of [SPEC-004](SPEC-004-rendering-subsystem.md#non-functional-requirements) hold at the level "High", with a resolution that the game chooses.
- **N-2, long songs:** the work for one frame depends on what is in sight, not on the length of the song. The feasibility application goes through all notes from the first one in every frame.
- **N-3, preparing:** everything that a song can show at the chosen level is prepared before it starts (SPEC-004, F-8).
- **N-4, borders:** `rendering` imports only what ADR-0005 allows. What is visible is calculated and tested in Node.js.
- **N-5, content:** everything is drawn by our own code. There are no textures, models, or pictures from elsewhere.

## User scenarios

1. A fast solo mixes HOPOs and taps in a star power phrase. The player sees from the middle of each star how to play it.
2. A laptop does not reach 60 frames even at its lowest resolution. The player chooses "Low". The stage gets plain, and the notes stay as they were.
3. A player who gets dizzy from moving backgrounds turns on reduced motion. Only the neck moves.
4. A left-handed player turns on Lefty Flip, and green comes on the right.

## Acceptance criteria

- **AC-1:** Given notes, chords, open notes, and sustains at known times, then the place, length, and kind of each drawn part are those of F-2 to F-4, also with a changed tempo.
- **AC-2:** Given hit and missed notes, played and missed sustains, and a pause, then F-5 to F-7 hold.
- **AC-3:** Given one note of each kind, usual and in a star power phrase, on a real canvas, then: the cap of a HOPO is brighter than that of a strum; the clear part of a tap shows the neck; a star reaches beyond the outline of a round note; and no two kinds give the same picture.
- **AC-4:** Given a HOPO on a lane, then the neck around it is as bright as around a strum. Given a star, then it is unchanged from a tenth of a lane beyond its outline.
- **AC-5:** Given a missed note of any kind, then it is gray, and it has neither a shining cap nor a blue edge.
- **AC-6:** Given a note on top of a sustain, then the color of the note is seen there.
- **AC-7:** Given a held fret, a hit, and a hit open note, then the frets and flames of F-12 are lit, and no others. Given a paused song, then two frames are the same.
- **AC-8:** Given each level, then exactly the parts of F-14 are drawn. Given another level than before, then the resolution is measured again.
- **AC-9:** Given reduced motion, when only the time goes on and nothing on the neck is in sight, then stage and frets stay the same. Given a standing note of each kind, then it stays the same too.
- **AC-10:** Given mirrored lanes, then each part of F-17 is at the mirrored place, with its own color.
- **AC-11:** Given songs of 100 and of 100,000 notes with the same notes in sight, then the same number of notes is looked at for a frame.
- **AC-12:** Given more notes or sustains in sight than can be drawn, then the farthest ones are left out, and nothing fails.
- **AC-13:** Given a prepared highway at each level, when its first frame is drawn, then no shader is built and no texture is sent any more.
- **AC-14:** Given the check page in the real build, then it draws every kind in every state in Chromium and Firefox, without a violation of the policy of ADR-0015.
- **AC-15:** Given the dense synthetic song of the feasibility application, then N-1 holds on the typical PC in Edge and Firefox, and on the MacBook in Safari and Chrome.
- **AC-16:** Given the move is done, then no code of the highway exists twice, and the tests of the feasibility application pass with `src/rendering`.
- **AC-17:** The owner finds all kinds easy to tell apart at full speed: at each level, with reduced motion, and through filters for the three common kinds of color vision deficiency.

## Edge cases

| Case | Behavior |
| --- | --- |
| A song without notes, beats, or star power | The empty neck moves |
| Notes that are closer together than their own size | They overlap, and the nearer one is in front |
| A sustain that is longer than the neck | It reaches to the far end |
| A chord with an open note | The fretted note sits on the bar |
| The same note starts again while its sustain is still on the way | Both are drawn |
| The time goes back after a pause | Nothing flies backward, and no effect starts again |
| A long gap between two frames | Effects move on by at most 50 ms |
| The song is ended during an effect | The next one starts without its flames and sparks |

## Dependencies

- [SPEC-004](SPEC-004-rendering-subsystem.md), which draws the highway. Its manual checks are open, but none of them can change what is described here.
- [ADR-0006](../../decisions/0006-chart-model.md) for notes, kinds, and lengths.
- No new package.

## Testing strategy

| Criterion | Test level or manual check |
| --- | --- |
| AC-1, AC-2, AC-10, AC-11, AC-12 | Node.js, from plain values |
| AC-3 to AC-9, AC-13 | Chromium with Vitest, on a small real canvas. AC-10 also for one note, a fret, and a flame |
| AC-14 | Smoke test in Chromium and Firefox. It checks that everything can be built, because drawing four whole pictures without a graphics chip took more than a minute on GitHub |
| AC-15 | Agent on the typical PC. **Manual on the MacBook,** because no automation here reaches it |
| AC-16 | `pnpm run verify`, and a search for each moved name |
| AC-17 | **Manual,** because only a person can judge it. The check page offers the filters |

The manual checks join the [saved round](../../development/milestones.md#manual-checks-saved-for-later). The minimum tested PC is needed only if the typical PC or the MacBook get worse than before.

## Open questions

### Decided by the owner

On 2026-12-30, with the approval of this specification:

| | Question | Decision | Why, and the alternative |
| --- | --- | --- | --- |
| D-1 | Build it now, before M5 is complete and before the chart formats? | **Yes,** as an early start of Phase 6 that is limited to this specification | Only your manual checks keep M5 open, and nothing here depends on them. The design is fresh, and the highway needs no chart files. The price: it stays invisible to players until library and gameplay exist. Alternative: follow the order of the roadmap and begin with the chart formats |
| D-2 | Which levels of graphics quality? | **The three of F-14.** "High" is the default | [Measured at 1080 lines](../../../prototypes/SPK-022-adaptive-resolution/README.md): multisampling takes about 6 of 11 ms on the MacBook, so it goes first. The glow takes 1.3 to 1.8 ms on the MacBook and the minimum tested PC, and the lights of the stage up to 1 ms on the latter. Sparks take at most 0.2 ms, so they stay. Nobody has seen "Medium" and "Low" yet, so you judge their look in AC-17. Alternative: only "High" and "Low" |
| D-3 | What does reduced motion turn off, and when? | **F-16. Until there is a setting, the wish of the operating system counts** | Browsers pass that wish on, so nobody has to search for it. Alternative: off until the player chooses it in the game |
| D-4 | Does the highway mirror its lanes now? | **Yes** | Everything is placed through one function, so it costs little now and more later. Keys and setting follow with their own specifications |
| D-5 | Should players be able to choose the speed of the notes? | **Yes, but later.** It is the proposed requirement FR-037 now, and the speed stays at 13 | No requirement asks for it. How dense notes look depends on the speed, so many players will want to change it (**assumption**). Alternative: a fixed speed for everybody |

### Technical questions

| Question | Blocks | Who |
| --- | --- | --- |
| Does another level need the shaders to be built again, and how long does that take? | Nothing. **Answered:** see the [results](#results) | Agent |
| Why did Firefox need up to 0.28 ms more for the chosen notes at 1080 lines, and nothing more at 1440? | Nothing. **Answered:** see the [results](#results) | Agent |

## Implementation plan

Approved together with the specification: the evaluation that the [quality standard](../../development/code-quality.md#bringing-existing-code-to-src) asks for. Paths are below `feasibility/`.

| Part | Outcome | Reason | Tests that protect its behavior |
| --- | --- | --- | --- |
| `src/chart/chart.ts`, and the type of a beat | Move to `src/chart` | Pure, and it follows ADR-0006 | The type check |
| `src/chart/beats.ts`, `tempo-map.ts` | Stay | They belong to the chart formats | Unchanged |
| `src/rendering/highway-state.ts` | Refactor, then move | The behavior is right. One function does everything, goes through the whole song in each frame (N-2), and its type depends on the plain view | `highway-state.test.ts` |
| `highway/notes.ts`, and `checks/catalog/versions.ts` and `paints.ts` | Rewrite as one part | The first draws the old notes, and the others were made for comparing. Of the first, only the open notes stay | `highway-state.test.ts` for what is drawn. New tests for AC-3 to AC-6. Pictures of the catalog before and after |
| `highway/neck.ts`, `frets.ts`, `sustains.ts`, `stage.ts`, `theme.ts`, `shaders.ts` | Refactor a little, then move | The structure is right. Mirroring, levels, and reduced motion are missing | `highway.browser.test.ts`, and pictures before and after |
| `highway/effects.ts` | Refactor, then move | Flames and sparks are two responsibilities, and levels treat them differently | New tests for AC-7 |
| `highway/highway.ts` | Refactor, then move | It places everything and also keeps count of sparks | `highway.browser.test.ts` |
| `rehearsal.ts` | Refactor, then move | It must show the new notes at each level | New test for AC-13 |
| `checks/catalog/` | Move to the check pages of the game | It then shows what the game draws. The comparison with the old notes ends | `catalog.spec.ts` |
| `src/rendering/plain-view.ts` | Stays | See [out of scope](#out-of-scope) | Unchanged |

Order: pictures and measurements of today; chart model; state; the parts that keep their look; notes; mirrored lanes; reduced motion; levels; check page; and the same measurements again. The feasibility application uses the new highway from the
step in which it moves. Each step is one or more commits, with `verify` green.

### Risks

- **The look can change without a failing test.** So pictures of the same moments are compared before and after each move, on the same computer.
- **Levels multiply what must be prepared.** Only the chosen one is prepared, and AC-13 runs for each.
- **If the MacBook gets worse with the new notes,** N-1 fails there late, because it can only be measured by the owner. The resolution then goes down by itself, and the notes can be simplified without changing their shape.

## Results

**Built** on 2026-12-30. Every criterion holds in automated tests, except for what the owner has to check: AC-15 on the MacBook, and AC-17.

| Criterion | Evidence |
| --- | --- |
| AC-1, AC-2, AC-11 | `tests/rendering/highway/highway-state.test.ts`. The song of 100,000 notes looks at the same notes as the one of 100, and up to 40 more for finding the first of them |
| AC-3 to AC-10, AC-13 | `tests/rendering/highway/highway.browser.test.ts`, and for AC-8 also `picture.browser.test.ts` |
| AC-12 | `tests/rendering/highway/most-notes.test.ts` |
| AC-14 | `tests/smoke/highway.spec.ts`, in Chromium and Firefox |
| AC-15 | Below |
| AC-16 | The moved files exist once. The feasibility application passes its tests with `src/rendering/highway/` |

Seven deliberate mistakes, such as a lamp on a missed note, a wider star light, or an incomplete rehearsal, made the tests of AC-4, AC-5, AC-8, AC-9, AC-10, and AC-13 fail.

**The look did not change unnoticed.** Seven pictures of fixed moments were compared:

- Dividing the highway into smaller parts, and moving it, changed no pixel.
- Building the notes as one part changed the order in which overlapping parts are drawn, at the edges of notes and in the distance. Before, that order depended on the first frame. In the four moments that are not full of sparks, at most 352 of 2 million pixels changed by more than 8 of 255.
- Sparks fly by chance, so pictures with sparks differ.

**A song in the feasibility application** (AC-15), 20 seconds at 1080 lines in a hidden window on the typical PC, with a display of 180 Hz:

| | Edge 159 before | Edge after | Firefox 162 before | Firefox after |
| --- | --- | --- | --- | --- |
| Frames per second | 180.0 | 180.0 | 180.0 | 179.2 |
| 99% of frames below | 5.65 ms | 5.65 ms | 5.55 ms | 5.55 ms |
| Work of the game in a frame: median, 99% below | 0.45, 0.95 ms | 0.45, 0.95 ms | 0.95, 1.65 ms | 0.85, 1.95 ms |

- Edge: the median of five runs each, old (`01096c2`) and new taking turns. Firefox: one run each. Every limit of N-1 held in every run.
- **Edge sometimes loses frames in a hidden window, with the old code too.** In the fifth pair, the old code fell to 87.6 frames per second and the new one to 148.6. They count 2,334 and 98 missed frames, which leaves out gaps shorter than one and a half frames. In the other four pairs, neither missed any. Before the pairs, 2 of 5 runs with the new code missed 374 and 166. The reason is not known.

**What a level saves** on the typical PC. Median of three measurements of a whole frame with every kind of note, in a hidden window:

| Lines | Edge: High, Medium, Low | Firefox: High, Medium, Low |
| --- | --- | --- |
| 540 | 0.65, 0.62, 0.47 ms | 1.09, 1.11, 0.87 ms |
| 1080 | 0.92, 0.88, 0.53 ms | 1.08, 1.03, 0.85 ms |
| 1440 | 1.42, 1.28, 0.77 ms | 1.48, 1.17, 0.92 ms |

This computer is far from its limit, so the MacBook decides whether the levels are worth their place.

**Answers to the technical questions:**

- **Another level builds at most one shader,** the background of "Low" when it is first used. Changing the level took 4 to 15 ms in both browsers.
- **Firefox needs nothing more for the chosen notes that can be told from chance:** 1.08 ms at 1080 lines now, after 1.26 ms for the same notes, and 0.98 ms for the former ones.

**Found and fixed on the way,** each with a regression test:

- With reduced motion, the sparks of the preparation stayed on the frets for the whole song.
- Looking only at notes in sight first cut off the flames of a hit when the corrections of the calibration are large, because the note has then already left the picture. Found by the code review. The song measured above has no such corrections.

**Different from the plan:** the feasibility application measures its resolution once more, because what it kept has no level. It follows the operating system's wish for reduced motion, and always uses "High".

## Change log

| Date | Change | Approval |
| --- | --- | --- |
| 2026-12-30 | First version | Approved by the owner on 2026-12-30 |
| 2026-12-30 | Results, and the answers to the technical questions | Not needed |
