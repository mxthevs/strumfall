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
