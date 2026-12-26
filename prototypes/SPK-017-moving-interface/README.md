# SPK-017: Moving interface

- **Status:** Running; ready for the owner to judge
- **Questions:** RQ-043
- **Informs:** The specifications of the HUD and menus

## Hypothesis

The options chosen in [SPK-016](../SPK-016-interface-mockups/README.md) stay readable and still feel like a game when they move. It is confirmed if the owner accepts them, or accepts
them with changes, after using them.

## Environment

The owner's Windows PC (Ryzen 7 9800X3D, 180 Hz display) with Edge and Firefox, 2026-12-25. This is not the minimum tested PC.

## Implementation

| File | Contents |
| --- | --- |
| `highway.mjs` | The highway in Three.js 0.188.0: both note styles, the meters, fire, stage, and crowd |
| `game.mjs` | A made-up song that plays itself, and the container beside the neck |
| `menu.mjs` | The main menu and the song list |
| `themes.mjs` | Five color themes. Fret colors do not change with the theme |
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

## Test procedure

```bash
pnpm install
```

```bash
node prototypes/SPK-017-moving-interface/run.mjs
```

Open `http://localhost:4182`. Add `--shots <folder>` to save pictures from Edge, or `--measure edge` or `--measure firefox` to measure frames.

## Results

- **Alignment:** the centers of the frets are at 84.06% of the screen height, and the thick line runs from 82.08% to 86.14%.
- **Frame rate at 1920×1080** after the first review, in a visible window that stayed in front:

| Scene | Edge, frames per second | Edge, longest frame | Firefox, frames per second | Firefox, longest frame |
| --- | --- | --- | --- | --- |
| Going well (7 s) | 180.0 | 5.7 ms | 180.0 | 5.6 ms |
| Star power (7 s) | 178.4 | 66.6 ms | 180.0 | 5.6 ms |
| About to fail (7 s) | 180.0 | 5.7 ms | 180.0 | 5.6 ms |
| Scrolling the song list (5 s) | 180.0 | 5.7 ms | 180.0 | 5.6 ms |

- **Edge sometimes pauses once for 60 to 95 ms** when star power or the alarm begins. No script runs during the pause, and Firefox does not have it. Preparing all
  shaders at the start removed late frames from the first scene but not this pause, and keeping the display layers ready did not remove it either. The cause is
  unknown. It must be found before the HUD is built for the game, because a player would notice it.
- **Long titles:** in Firefox, the slide had not started 0.4 seconds after a song was selected, and was running after 0.9 seconds.
- **Keys:** moving through the song list, going back, and starting a song worked in Firefox with simulated key presses, and so did holding and releasing a fret.
- No errors or warnings in Edge, and no sideways scroll at 400, 720, or 1440 pixels.

## Limitations

- The song plays itself without sound. Scoring, the meters, and hits are imitations, and nothing here tests input or timing.
- The menus work with keyboard and mouse only, not yet with a guitar or controller (FR-027).
- "Add music", "Customize", "Calibrate", and "Settings" do nothing.
- Not measured on the minimum tested PC. Not tested in Safari. In Firefox, only a few pictures were checked.
- With star power on, every note still has the same color. Color vision filters were not repeated here.

## Conclusion

The owner accepts the direction. The verdict on the changes from the first review is pending.

## Follow-up work

Apply the owner's changes, measure on the minimum tested PC, add guitar and controller navigation, and choose a theme and typefaces (G4).
