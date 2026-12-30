# Visual direction

What the game should look like, according to the owner on 2026-12-25. It answers RQ-022. The owner chose the
layouts from moving prototypes on 2026-12-26 and closed the design exploration.

## References

The owner supplied five screenshots. They show other games, so they are described here and not stored in the repository.

| Reference | What to take from it |
| --- | --- |
| Guitar Hero 5 style highway | **Main direction for notes and neck:** round, metallic notes with white caps, colored rings at the strikeline, thick glossy sustains, a dark patterned neck that fades out in the distance |
| Guitar Hero 3 | How the multiplier is shown, on an amplifier; the rock meter as a gauge; star power as a row of lamps that light up |
| Rock Band style highway in YARG | **Second preset:** rectangular notes, thin glowing sustains, the multiplier at the bottom center of the neck |
| Clone Hero's older menus | Menus that feel like a game: large type over a moving background, few choices at a time, colored fret buttons as hints |

## Direction

- **Two presets:** the main style and a Rock Band style. Both use the same gameplay (NFR-508).
- **A look of our own.** The references set the mood and the level of quality. All artwork is original: no textures, models, fonts, or
  logos from these games, and no close copies of them ([policy](../licensing/policy.md)).
- **Every screen feels like a game, not a website** (NFR-509): main menu, library, settings, and pause.
- Notes stay readable whatever effects are active (NFR-506), and colors are never the only cue (NFR-403).

## Kinds of notes

Asked for by the owner on 2026-12-28: players of Clone Hero should recognize each kind of note at once. The notes are still our own, made from
scratch, and not a copy of its pictures. **This is a direction, not a final design.** The versions to choose from come
[before the specification of the highway](../development/roadmap.md#note-design-before-the-highway).

It applies to the main preset. The reference is the page [How to play](https://wiki.clonehero.net/books/clone-hero-manual/page/how-to-play) of Clone Hero's
manual, whose pictures were looked at on 2026-12-28 and are not stored here.

| Kind | In the reference | In the feasibility application on 2026-12-28 | Direction |
| --- | --- | --- | --- |
| Strum | White cap, black ring, and full color with reflections that move | The same parts, but the color does not move | Keep the parts, and let the reflections move |
| Hammer-on or pull-off (HOPO) | A strong white glow around the cap | Almost the same as a strum: only the cap is a little brighter | A glow that sets it apart from a strum at full speed |
| Tap | White cap and black ring. The color is only an edge around a transparent middle | The opposite: full color and a black cap | A hollow, transparent middle with a colored edge |
| Any kind in a star power phrase | A turning star with a glowing cyan outline. The differences between the kinds stay | A turning star with a blue outline that does not glow | The outline glows, and the kinds stay as easy to tell apart |

- The kinds differ in shape and light, not only in color (NFR-403), and stay readable with every effect active (NFR-506).
- With reduced motion, they can be told apart without their movement (NFR-403).
- Transparency and glow cost frame time. Each version is measured before one is chosen.
- Still open: how the same differences look on open notes and in the rectangular preset.

### Three proposals

Made on 2026-12-30, for the owner to choose from. They can be seen side by side in the [catalog of notes](../../feasibility/README.md), and parts of them can be mixed. **None is chosen yet.**

| | Strum | HOPO | Tap |
| --- | --- | --- | --- |
| **A: metal** | The notes of today, with reflections that run around | The cap shines and glows | A colored edge around a clear middle, with the black ring and the white cap |
| **B: light** | Flatter, with a white edge | The edge and the cap shine white, and light falls on the neck | Only a shining colored edge and a small white ring |
| **C: machined** | Dark notches that turn | Smaller, inside a separate white ring, with a shining cap | A colored edge in three pieces that turns, and a small cap |

In all of them, stars have an outline that lights the neck. An open HOPO shines, and an open tap is two colored lines with a clear middle.
With reduced motion, nothing on the notes turns or runs. Colors were not checked with color vision filters yet.

**Cost, verified** on 2026-12-30 on the typical PC, with the button "Measure all" in hidden windows. Each value is the median of three measurements of a whole frame with every kind of note:

| At 1080 and 1440 lines | Edge 159 | Firefox 162 |
| --- | --- | --- |
| Today | 0.90, 1.44 ms | 0.91, 1.41 ms |
| A | 0.96, 1.46 ms | 0.99, 1.49 ms |
| B | 0.95, 1.47 ms | 0.98, 1.48 ms |
| C | 1.06, 1.54 ms | 1.03, 1.51 ms |

The three measurements of one version differ by up to 0.24 ms, so on this computer the differences are hardly more than chance. Slower computers can show more.

## Choosing with prototypes

The owner requires mockups and prototypes before any interface is settled:

1. **Mockups:** at least three still options for the gameplay display and three for the menus, shown side by side with the same content. **Ready since
   2026-12-25:** [SPK-016](../../prototypes/SPK-016-interface-mockups/README.md).
2. **Moving prototypes:** the chosen options with moving notes, because a layout that looks good still may be hard to read in motion. **Ready since
   2026-12-25:** [SPK-017](../../prototypes/SPK-017-moving-interface/README.md).
3. **Decision:** the owner picks one of each, or a mix. **Made on 2026-12-26,** after three rounds of changes.

**The decision.** Details can still change during development, because building the game and its rules may show gaps or better options. Such changes are
recorded here:

- **Playing: on the neck.** Rock meter on the left edge and star power on the right, shown by one fluorescent tube each, without text labels. The base of the neck stays
  empty. Score, stars, streak, and song length sit in a container to the right of the neck. Text at the top is only for streak messages. Star power also
  changes the sustains.
- **Main menu and song list: big type.** Long titles slide after about half a second, and the list shows clearly that it scrolls.
- **Theme: black and silver.** It is the only one kept. The neck is graphite with a notched pattern, and the player can choose the pattern.
- **Multiplier on a guitar pick:** gray, orange, green, and purple for ×1 to ×4, and the star power color during star power. A golden border means that no note was missed.
- **Star notes, main preset:** they turn clockwise, seen from above, once in four seconds, as in [Clone Hero](https://wiki.clonehero.net/uploads/images/gallery/2023-06/green-strum-sp.webp). Corrected by the owner on 2026-12-28; the
  prototype turns them the other way.
- **Whammy bar:** the sustain splits into two twisting strands, in both presets.
- **Open notes:** a purple bar across the neck, as a thin glass tube in the rectangular preset. Their sustain is a clear band with bright edges. In star notes, the star
  power color and purple flow through the bar. A hit lifts all frets a little less than a press, turns their centers yellow, and raises purple flames.
- **No-fail setting:** it hides the rock meter.
- **Frets rise when pressed,** in both presets. The stage behind the neck stays gray, so that it does not compete with the notes.

Every option, and every later change, is judged on the same points:

| Point | How to judge it |
| --- | --- |
| Readability | The player can read the notes at high speed, and see multiplier, star power, and rock meter without looking away from the neck |
| Feel | It looks like a game and has its own identity |
| Accessibility | It still works with color vision filters and with reduced motion |
| Cost | Frame time on the minimum tested PC |
| Fit | It works at 1280×720 up to 2560×1440, and with both presets |

Cost on the minimum tested PC and color vision filters on the final version are still to be checked. The specifications of the gameplay display and menus start from
this decision and need their own approval (G7). The work is planned in the [roadmap](../development/roadmap.md).
