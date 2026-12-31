# Guide to the menus

How every menu of the game looks and behaves, so that a new screen fits the others. The direction behind it is in [visual direction](visual-direction.md), and [SPEC-008](../specifications/features/SPEC-008-setlist.md) introduced it. The values are in `src/ui/menus.css` and `src/ui/library.css`, which count if this page disagrees.

## Look

| Part | Rule |
| --- | --- |
| **Background** | Gray light that flows slowly, darker on the left, where the text is. It never gets brighter than text can stand, which a test checks, so no screen needs a dark surface below its text. Without WebGL, the page is black |
| **Colors** | Black, white, and grays. The five fret colors belong to frets: in menus, they appear only in the lines of the title and beside the name of a fret. A red of its own marks the highest intensity. A state is never told by color alone |
| **The chosen thing** | A white slanted bar with black text. There is one on each screen at most |
| **Headings and song titles** | League Gothic (`--heavy`), upper case, slanted by 7 degrees (`--slant`) |
| **Everything else** | Sofia Sans Condensed (`--plain`), upright. Letters that it does not have come from the computer |
| **Keys** | JetBrains Mono (`--keys`), in a thin frame |
| **Buttons and fields** | A thin light border on black, with square corners |
| **Sizes** | In `--u`, one pixel of a screen of 1280×720. It grows with the window and never gets too small, so enlarging the text works |

## Behavior

- **Every screen** has its title, "Back" (except the main menu), and a bar at the bottom with the keys that work there. In the main menu, the bar also has the music.
- **During a song,** nothing covers the notes. Its pause and its result are one frosted menu in front of the picture (`SongMenu` in `src/ui/song-menu.tsx`). "Up" and "down" go through its controls, and its first main button has the focus.
- **Held keys:** "choose" and "back" count once for each press, so that a held key does not go on in the next screen.
- **Actions, not keys:** a screen reacts to actions such as "up" and "choose" (`src/ui/menu-actions.ts`). Guitars and controllers press the same keys (`src/ui/pad-menu.ts`), so a screen that works with the keyboard alone works with them too. A button that a browser opens only for a real key or click gets `data-needs-key`.
- **Hints** name the controls of the device that was used last. Write them for the keyboard, and `src/ui/key-hints.tsx` translates them.
- **Focus:** a new screen focuses its list or its title. The white bar shows the focus of lists. Everything else gets a visible outline.
- **Controls** are our own where browsers draw them differently: `Choice` instead of `select`, and `Switch` for on and off. What opens above a screen is dark glass (`.frosted`).
- **Lists of songs** have the same order, sections, search, and filters wherever they appear (`src/ui/use-song-lines.ts`, `src/ui/song-options.tsx`).
- **After a choice with the mouse,** the keys go back to the list. With the keyboard, the focus stays where it is.
- **Movement** is short and never needed to understand something. With reduced motion, everything stands still.
- **Unknown facts** are left out. The game never shows an empty field, a zero, or a guess in their place.
