# SPK-017: Moving interface

- **Status:** Completed (2026-12-26)
- **Last result:** 2026-12-28
- **Code:** [at the tag `spikes-final`](https://github.com/mxthevs/strumfall/tree/spikes-final/prototypes/SPK-017-moving-interface). The commands below work only there
- **Questions:** RQ-043
- **Informs:** The specifications of the HUD and menus

## Hypothesis

The options chosen in [SPK-016](../SPK-016-interface-mockups/README.md) stay readable and still feel like a game when they move. It is confirmed if the owner accepts them, or accepts
them with changes, after using them.

## Environment

The owner's Windows PC (Ryzen 5 5600X, GeForce RTX 5060, 1920x1080 at about 180 Hz) with Edge and Firefox, 2026-12-25. This is not the minimum tested PC.

## Implementation

| File | Contents |
| --- | --- |
| `highway.mjs` | The highway in Three.js 0.188.0: both note styles, the meters, fire, stage, and crowd |
| `game.mjs` | A made-up song that plays itself, and the container beside the neck |
| `menu.mjs` | The main menu and the song list |
| `theme.mjs` | The black and silver theme, and the fret colors |
| `pick.mjs` | The multiplier on a guitar pick |
| `liquid.mjs` | The moving menu background |
| `performance.mjs` | The performance test for computers that agents cannot reach |
| `index.html` | The page with all switches |

All artwork is drawn in code. The text uses fonts that are already on the computer.

**Fret placement.** YARG places the frets and the notes from one shared strikeline position, and gives every lane an equal share of the neck
(YARG `f5bfbe6`, `Assets/Script/Gameplay/Visuals/TrackElements/TrackElement.cs` and `Visuals/Fret/FretArray.cs`). The prototype follows the same idea in its own
code: frets, thick line, and arriving notes all use `z = 0`. In SPK-016 the line was drawn slightly in front of the frets.

**Sustains in star power.** YARG gives a sustain the same color as its note (`Guitar/FiveFretGuitarNoteElement.cs`). Here, star power also runs weak lightning along it.

**Multiplier.** The owner crossed it out at the base of the neck without naming a new place. It is now in the container, on a guitar pick that fills up toward the
next multiplier.

## First review

The owner liked the direction and asked for these changes on 2026-12-25. All are applied:

| Part | Change |
| --- | --- |
| Glow | Weaker everywhere; frets no longer glow when idle |
| Stage | Gray without a hue, and no amplifiers. Only the beams take a color |
| Neck | Graphite in every theme, with a gray notched pattern. Six patterns to choose from |
| Star power | No lightning along the neck, only a steady light on its edges. Weaker lightning on sustains |
| Meters | One shorter fluorescent tube for each |
| Frets | Rise when pressed and go down when released, in both styles |
| Star notes, round style | No circle below, a border in the star power color, and a slow spin |
| Rectangular style | Glass pills with moving liquid and metal ends; frets with thin borders, divided in half, with metal between them |
| Container | Five stars that fill up replace the numeric timer, the lower bar, and the star with a number |
| Menus | Blurred lights instead of circles, button hints shaped like guitar frets, and the colored lines below "FALL" |
| Theme | Black and silver comes first |

In the rectangular style, star notes have silver liquid and ends in the star power color.

## Second review

The owner asked for these changes on 2026-12-25. All are applied:

| Part | Change |
| --- | --- |
| Container | Smaller streak and stars, so that the container is lower than the pick |
| Multiplier | A solid number with a color for each step: gray, orange, green, purple, and the star power color. It does not move |
| Full combo | The pick has a golden border as long as no note was missed. Borders are thinner |
| Sustains | Rounded ends. With the whammy bar down, the beam splits into two twisting strands, as in YARG, in both styles |
| Meters | Shorter, with clearer glass and a ring at the point where star power can be used |
| Never fail | A switch that hides the rock meter |
| Rectangular style | One metal frame, cut from a single piece, around all frets |
| Menus | A background that flows like liquid, and colored lines from the end of the "F" to the last "L" |
| Theme | Only black and silver |

YARG passes a smoothed whammy amount to a shader (`Visuals/TrackElements/SustainLine.cs`). That shader was not in the copy that was read, so the strands follow the
owner's picture and are our own code.

### Follow-up on 2026-12-26

- **Whammy strands:** both ends are loose and swing, and the width of each strand changes on its own, so the pattern is not symmetric.
- **Jagged edges:** the owner saw them on the meters and, at small sizes, on the frets. See the results.

### Open notes on 2026-12-26

The owner asked for open notes, which no prototype had shown. The rules come from [RES-007](../../docs/research/findings/RES-007-chart-model.md). The "Open notes" switch starts
eight seconds with every case.

| Case | Round style | Rectangular style |
| --- | --- | --- |
| Strummed | A purple bar with a black line on a white base | A glass tube with purple liquid and metal ends |
| Hammer-on or tap | No black line, and a bright line on top | Thinner, with the same bright line |
| Star note | The base takes the star power color. Inside the bar, that color and purple flow from right to left | Long sleeves in the star power color, and the same flow |
| Together with a fret | The fretted note sits on the bar | The tube is thinner, so that the fretted note stands out |
| Sustain | A clear band over the middle three lanes with bright edges, so that notes on top of it stay readable | The same, with thinner edges |
| Whammy bar | The two edges become the two strands | The same |
| Hit | All frets rise to 65% of the height of a press, their centers turn yellow, and purple flames rise. In a chord, the fretted note keeps its own flame and full height | The same |

In the first version of the rectangular style, star notes had a silver tube like other star notes. A fretted star note in the same chord could not be seen against it, so
the tube has its own colors.

The owner then asked for three changes: the hit as in Clone Hero, the flow in star notes, and a thinner tube. The flow follows the
[animation in the Clone Hero wiki](https://wiki.clonehero.net/uploads/images/gallery/2023-06/open-strum-sp.webp) (accessed 2026-12-26): 16 frames of 50 ms, in which the colors
cross the bar once. Only the motion was taken from it. While an open sustain is held, the frets go back down so that the frets pressed for other notes stay clear;
how Clone Hero behaves there was not checked.

The button in the middle of the round frets had been invisible, because its surface faced inward. It is drawn now, so a pressed fret also lights up in its color.

## Test procedure

```bash
pnpm install
```

```bash
node prototypes/SPK-017-moving-interface/run.mjs
```

Open `http://localhost:4182`. Add `--shots <folder>` to save pictures from Edge, or `--measure edge` or `--measure firefox` to measure frames.

### On other computers

`node prototypes/shared/host.mjs` with this folder, `index.html`, and its modules makes the copy to host. It needs no import map, which Firefox 161 ignored on the host
([SPK-006](../SPK-006-note-highway/README.md#minimum-tested-pc)).

The page is also hosted as a private page of the owner, where the performance test saves its report with the page. On the minimum tested PC:

1. Plug the laptop in, set the power mode to its usual setting, and close other heavy programs.
2. In Firefox, open the hosted page, wait until the highway moves, and press **Start the test** at the bottom. Do not touch the computer until it says "Finished".
3. Do the same in Chrome.
4. Run the older test of [SPK-006](../SPK-006-note-highway/README.md) in both browsers. It compares the graphics libraries, which this page cannot do.
5. Tell the agent which power mode was set, whether anything looked wrong, and whether a page asked to run again.

The goal is at least 60 frames per second in every scene at 1920×1080 (NFR-201). If only the 720p scene reaches it, lower graphics settings are needed.

**Full-speed time** is the average time per frame when the display is not waited for, over groups of 30 frames. A first version forced the graphics card to finish after every
frame. In Firefox that wait dominated, with 9 to 16 ms at every size, so the read now happens once per group.

## Results

- **Alignment:** the centers of the frets are at 84.06% of the screen height, and the thick line runs from 82.08% to 86.14%.
- **Frame rate at 1920×1080** after open notes were added, in a visible window that stayed in front:

| Scene | Edge, frames per second | Edge, longest frame | Firefox, frames per second | Firefox, longest frame |
| --- | --- | --- | --- | --- |
| Going well (7 s) | 180.0 | 5.7 ms | 180.0 | 5.6 ms |
| Star power (7 s) | 180.0 | 5.7 ms | 180.0 | 5.6 ms |
| About to fail (7 s) | 180.0 | 5.7 ms | 180.0 | 5.6 ms |
| Open notes (7 s) | 180.0 | 5.7 ms | 180.0 | 5.6 ms |
| Scrolling the song list (5 s) | 180.0 | 5.7 ms | 180.0 | 5.6 ms |

- **Performance test on the owner's PC (2026-12-26),** one full run in Edge, not in full screen: 180 frames per second and no late frame in all ten cases, including one minute of
  play. Full-speed time was 0.7 ms at 1280×720, 1.3 to 1.5 ms at 1920×1080, and 2.2 ms at 2560×1440. In Firefox, a short run of the same cases gave 1.5, 2.0 to 2.1, and 2.9 ms.
- **The first version missed the goal on the MacBook Air M1 at 1920×1080.** The owner ran the performance test there on 2026-12-26, in full screen, plugged in, at 60 Hz:

| Canvas | Chrome 158: frames per second, full-speed time | Safari 26.2: frames per second, full-speed time |
| --- | --- | --- |
| 1280×720 | 60.0, 7.6 ms | 59.8, 7.5 ms |
| 1920×1080, seven cases | 51.8 to 52.9, 16.1 to 16.2 ms | 43.6 to 45.9, 16.0 to 17.0 ms |
| 2560×1440 | 31.2, 28.2 ms | 27.4, 28.0 ms |
| Song list | 60.0 | 59.8 |

  The song hardly matters: all scenes cost the same, and the time follows the number of pixels, about 7.4 ms per million. So the cost is in full-screen work, not in notes or
  scripts. Outside the test, the page draws up to 2560×1440 on that display, which is the slowest case.
- **On the owner's PC in Firefox,** the hosted test ran in full screen and saved its report: 180 frames per second in all cases, with one gap of 28 ms in the song list.
- **Most of the cost is avoidable (Verified on the owner's PC).** Edge at 3840×2160, full-speed time with one part changed:

| Change | Time |
| --- | --- |
| None | 4.9 ms |
| Stage or neck drawn in one flat color | 4.7 to 4.8 ms |
| No bloom | 3.7 ms |
| No FXAA | 3.6 ms |
| Multisampling for the scene only, not for the later passes | 2.8 ms |
| No multisampling, FXAA only | 2.0 ms |

  The first version multisampled the buffers of every pass, although only the scene needs it. With the scene-only version, at most 0.001% of color values differed by more than 8 of 255, against
  0.000% between two runs of the first version. FXAA alone changed up to 1.2% of them. **Hypothesis, confirmed below:** the same change brings the MacBook to about 9 to 10 ms at 1920×1080. Its
  graphics chip is built differently, so only a run there can show it.
- **The change was applied on 2026-12-26.** Short runs on the owner's PC still held 180 frames per second in all ten cases. Reports of this version say "2, only the scene is
  multisampled". Full-speed time, before and after:

| Canvas | Edge | Firefox |
| --- | --- | --- |
| 1280×720 | 0.7, now 0.5 ms | 1.5, now 1.4 ms |
| 1920×1080 | 1.3 to 1.5, now 0.8 to 1.0 ms | 2.0 to 2.1, now 1.5 to 1.6 ms |
| 2560×1440 | 2.2, now 1.3 ms | 2.9, now 2.0 ms |

- **With the change, the MacBook reaches 60 at 1920×1080.** The owner repeated the test there on 2026-12-26, in full screen:

| Canvas | Chrome 159: frames per second, full-speed time | Safari 26.2: frames per second, full-speed time |
| --- | --- | --- |
| 1280×720 | 60.0, 4.8 ms | 60.0, 4.7 ms |
| 1920×1080, seven cases | 60.0, 10.0 to 10.1 ms | 58.7 to 60.0, 9.9 to 10.5 ms |
| 2560×1440 | 47.3, 17.2 ms | 40.8, 17.1 ms |
| Song list | 60.0 | 59.2 |

  In one minute of play, Chrome had 1 late frame of 3,599, and Safari 5 of 3,592. Safari had single gaps of 76 to 138 ms in three of the seven 1920×1080 cases and 104 ms in the song
  list, which has no highway. The older test of [SPK-006](../SPK-006-note-highway/README.md) shows such gaps in Safari too, so they are not specific to this look. Their cause is unknown.
  Chrome went from version 158 to 159 between the runs. Safari did not change and gained as much, so the browser update does not explain the result.
  2560×1440 still misses the goal, so the drawing size has to adapt to the computer.

- **The minimum tested PC holds 60 in both browsers, with room to spare.** The owner ran the test on 2026-12-28, in full screen at 60 Hz, plugged in, in the balanced power mode.
  No case had a late frame, and the longest gap was 16.8 ms in Chrome and 17.2 ms in Firefox:

| Canvas | Chrome 159: frames per second, full-speed time | Firefox 161: frames per second, full-speed time |
| --- | --- | --- |
| 1280×720 | 60, 2.6 ms | 60, 3.1 ms |
| 1920×1080, seven cases, one of them a minute long | 60, 4.9 to 5.3 ms | 60, 5.3 to 5.6 ms |
| 2560×1440 | 60, 8.4 ms | 60, 8.7 ms |
| Song list | 60 | 60 |

  It needs about half the time of the MacBook. The longest case lasted a minute, so this does not show that a whole song holds. A first try in Firefox did not start. It worked with a
  copy of the page that needs no import map ([SPK-006](../SPK-006-note-highway/README.md#minimum-tested-pc)).

- **Page effects over the highway made Edge pause.** When star power or the alarm began, Edge stopped once for up to 256 ms. The pause was there with the 3D drawing switched
  off and never with the page overlay hidden. Most of it came from the multiplier: text with CSS glows and moving colors. The pauses were gone after the pick was
  drawn on its own canvas, with all glows prepared at the start, and the other effects were shown once while the page loads. Firefox never paused.
  **Recommendation:** in the game, draw HUD parts with glows on a canvas or in the 3D scene, not with CSS effects.
- **Jagged edges had four causes**, found in enlarged captures at canvas widths of 700, 1280, and 1920 pixels:

| Cause | Fix |
| --- | --- |
| The glass of the meters was brightest exactly at its outline | It fades out at the outline |
| Reflections far brighter than white defeat multisampling, which runs before colors are brought into the range of the screen | Brightness of built-in materials is capped, and an FXAA pass runs last |
| Little detail at small sizes | Below 1920 pixels, the highway is drawn with up to twice the detail and scaled down |
| Sparks were hard squares | They are round and soft |

  The dotted outlines were gone in the same captures afterwards. The frame rates in the table above were measured with these fixes.
- **Menu text:** white text has a contrast of at least 7.1 to 1 against the brightest point of the background, over 60 seconds of motion. Songs far from the selected
  one are faded on purpose and have less.
- **Long titles:** in Firefox, the slide had not started 0.4 seconds after a song was selected, and was running after 0.9 seconds.
- **Keys:** moving through the song list, going back, and starting a song worked in Firefox with simulated key presses, and so did holding and releasing a fret.
- No errors or warnings in Edge, and no sideways scroll at 400, 720, or 1440 pixels.

## Limitations

- The song plays itself without sound. Scoring, the meters, and hits are imitations, and nothing here tests input or timing.
- The whammy bar is a key or a switch, and the song bends its longest notes by itself.
- The menus work with keyboard and mouse only, not yet with a guitar or controller (FR-027).
- "Add music", "Customize", "Calibrate", and "Settings" do nothing.
- Not measured for longer than a minute on the minimum tested PC. In Safari, only performance was measured. In Firefox, only a few pictures were checked.
- **The type depends on the fonts of the computer.** On the minimum tested PC, the owner saw other letters than intended in Firefox. The page loads no font, it only names fonts that
  Windows and macOS have. The game needs typefaces of its own, which is already planned (G4).
- With star power on, every note still has the same color. Color vision filters were not repeated here.

## Conclusion

Confirmed. The owner accepted the design on 2026-12-26 with the last changes to open notes, and closed the design exploration. Details may change during development. The
decision is recorded in the [visual direction](../../docs/vision/visual-direction.md).

## Follow-up work

**Star notes turn the wrong way** (`turn` in `highway.mjs`), as the owner noticed on 2026-12-28. The 16 frames of 50 ms of the
[animation in the Clone Hero wiki](https://wiki.clonehero.net/uploads/images/gallery/2023-06/green-strum-sp.webp) (accessed 2026-12-28) show a fifth of a turn, clockwise seen from above: one turn in four seconds.
Here they turn counterclockwise, once in 5.7 seconds. The prototype stays as it was; the highway of [SPEC-001](../../docs/specifications/features/SPEC-001-feasibility-application.md) is to do it right.

Let the drawing size adapt to the computer, add guitar and controller navigation and a real whammy bar, and choose typefaces (G4).
