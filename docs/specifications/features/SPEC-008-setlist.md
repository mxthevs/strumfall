# SPEC-008: Setlist and song selection

- **Status:** In progress
- **Requirements:** FR-005, FR-007, FR-018, FR-022, NFR-402, NFR-509. FR-038. In part: FR-027, FR-029, NFR-206, NFR-403, NFR-504 (see [out of scope](#out-of-scope))
- **Related ADRs:** Accepted: [0003](../../decisions/0003-preact-for-menus.md), [0005](../../decisions/0005-component-boundaries.md), [0012](../../decisions/0012-input.md), [0014](../../decisions/0014-local-storage.md), [0017](../../decisions/0017-rendering.md)
- **Approved:** 2026-12-30, by the owner (G7), with the recommendations D-1 to D-6 as they are, including album pictures and the preview (D-4), which confirms FR-038 (G6). It continues the early start of Phase 6, limited to this specification. The branch `phase-5-foundation` may be pushed after each increment

## Objective

The [library](SPEC-007-local-library.md) knows the player's songs, but shows them on a plain page. Players need to find a song among hundreds, and choose what to play in it, on screens that feel like a game.

This specification turns the owner's [choice of menus](../../vision/visual-direction.md#choosing-with-prototypes) into the main menu, the song list, and the choice of chart, instrument, and difficulty. It covers steps 3 and 4 of the
[roadmap](../../development/roadmap.md#phase-6-incremental-feature-development).

## Scope

- The main menu, and moving between the screens
- The song list: details of the chosen song with its album picture, a preview, and the place of its best score, search, sorting, filters, and groups of charts for one song
- Choosing chart, instrument, and difficulty
- The library page of SPEC-007 as a screen of its own, in the same look
- The moving background, and a short guide to colors, text, buttons, and focus for later menus

## Out of scope

| Topic | Belongs to | How it fits in later |
| --- | --- | --- |
| Playing the song | Gameplay | It receives the song, instrument, and difficulty that were chosen (F-22) |
| Guitar and controller in the menus (FR-027) | The specification of input (D-3) | Every screen reacts to the same few menu actions, whatever device they come from (F-4) |
| Real scores and stars | Scoring (FR-029) | They belong to the chart, instrument, and difficulty. Their place is there already, and says that the song was not played yet (F-26) |
| An icon for drums, keys, and vocals | The specification that makes them playable | One more icon in the same set (F-25) |
| Settings, calibration, and pause | Their own specifications | Each is one more screen |

## Functional requirements

### Screens

- **F-1:** The game opens with the **main menu:** Songs, Library, and About. "About" holds the log and "Delete everything" of [SPEC-002](SPEC-002-production-foundation.md). An entry that does nothing yet is not shown.
- **F-2:** If the library is empty, "Songs" explains how to add music and leads there. Dropping music works on every screen, as before.
- **F-3:** The look is the one of [SPK-017](../../../prototypes/SPK-017-moving-interface/README.md): black and silver, big type over a background that flows like liquid, few choices at a time. The background is drawn once and stays the same between the screens. It stands still with
  reduced motion, and while the page is hidden.
- **F-4:** Screens react to **menu actions:** up, down, left, right, page up, page down, first, last, choose, back, search, and options. In this version they come from the keyboard and the mouse:

| Action | Keys |
| --- | --- |
| Up, down, left, right | Arrow keys. Holding one repeats |
| Page up, page down, first, last | Page up, Page down, Home, End |
| Choose | Enter |
| Back | Escape and Backspace. In full screen, browsers use Escape to leave it |
| Search | `/`, or the search field itself |
| Options (sorting and filters) | Tab reaches them, as every other control |

  The keys that work on a screen are shown on it. While text is typed, only Enter, Escape, and up and down act on the list.
- **F-5:** Each screen has an address: `/`, `/songs`, `/library`, and `/about`. Opening one shows that screen, also after a reload, and "Back" then leads to the main menu. The back button of the browser goes back one screen. An unknown address opens the main menu. The address never contains
  anything about a song. The server must answer these addresses with the page of the game, with the same headers.
- **F-6:** Messages of the game appear on every screen, and progress of the library too, in short form.

### The song list

- **F-7:** It lists every song that the library lists and that can be played. The chosen song is large and in the middle, and the list moves under it. It shows its position, such as "Song 12 of 300". The mouse wheel and a click choose a song as well.
- **F-8:** Beside it are the details of the chosen song: its picture, album, genre, charter, year, length, its instruments with their intensity, and the best score. Title and artist are only in the list. An unknown value says "Unknown". **Each fact has its place,** whatever the song says, and nothing scrolls. A value that is too long is cut, and shown completely while the mouse is on it. An estimated length says so.
- **F-9:** **Intensity:** for each instrument, how hard its chart is according to `song.ini` (`diff_guitar` and the others for our instruments), from 0 to 6. `-1`, a missing, or an unreadable value shows nothing. A value above 6 counts as 6. The library reads and saves it as one more fact. It is drawn as five parts of a ring around the icon of the instrument, which fill up from 1 to 5. At 6, all five are red.
- **F-10:** A long title slides after half a second, and stands still with reduced motion. Then its row shows it smaller, in two lines.
- **F-11: Album picture:** the file `album` as PNG, JPEG, or WebP beside the chart or inside the `.sng`. It is read only for the chosen song, after the list has rested on it for a moment, and never changes the list. Until it is known, there is a blur in its place, not the drawn cover. The last 60 pictures stay ready, so going back to a song shows its picture at once. Without a picture, or if it cannot be opened or shown, a cover is drawn
  from the identity of the chart, so a song always has the same one.
- **F-35: Controls of our own:** a list of names to choose from, and a switch, look and work the same in every browser. The list opens with a click, Enter, Space, up, or down. In it, up, down, the first and last key, and typed letters move, Enter and a click choose, Tab chooses and goes on, and escape changes nothing.
  Everything in the line of the search has the same height. The mark that sets two guitars apart is always above the ring of the intensity.
- **F-36: Filters:** they open below their button on both screens. A button inside and escape close them, and the focus goes back to their button. They and the list of names are dark glass: what is behind them stays visible, but dark enough for the text, with or without the blur.
- **F-37: Typefaces:** the game brings its own, chosen by the owner, so that it looks the same on every computer: League Gothic for titles, Sofia Sans Condensed for all other text, and JetBrains Mono for keys. Letters that they do not have come from the computer.
- **F-34: Backdrop:** the album picture is also behind the details, blurred and at 35% of its brightness, and fades out towards the list. Even a white picture stays dark enough for the text. The last one stays until the next is known. Without a picture, only the background of the menus is there.
- **F-12:** A song that cannot be opened now stays in the list, and looks fainter. A strip on its cover says why, moves nothing, and leads to the library. Songs with a problem, and questions about copies, stay on the library screen. The list says how many there are.
- **F-13:** While the library changes, the chosen song stays chosen. If it is gone, the nearest one takes its place.

### Search, sorting, and filters

- **F-14: Search** looks in title, artist, album, genre, and charter. Every word that was typed must be in one of them, also as a part of a word. Case, accents, and punctuation do not matter. Results appear while typing, in the current order.
- **F-15: Sorting** by title, artist, album, year, length, or date added, in both directions. Symbols come first, then numbers, then letters, as in Clone Hero and YARG. Numbers in titles count as numbers, and case and accents do not matter. Songs without the value come last. Equal ones are ordered by artist and title. The default is title.
- **F-16: Jumping:** left and right go to the next or previous section (F-30). In the order by date added, which has no visible sections, they go to the next or previous group of songs that were added together.
- **F-17: Filters:** instrument, difficulty, genre, and "can be played now". Instrument and difficulty together mean that this very part exists. Search and filters combine. The screen always says that a filter is active, how many songs it leaves, and offers to remove it. No result
  is said in words, with the same offer.
- **F-30: Sections:** a line above each section says its name and how many songs it has. It can be closed and opened with a click, or with Enter while it is chosen. Closed sections stay closed until the page is closed. A search also looks into them, and shows what it finds.

| Order | Sections |
| --- | --- |
| Title, artist, album | The first character: "Symbols", "0-9", then each letter without its accent. Scripts other than Latin, Greek, and Cyrillic share "Other letters" |
| Year | Each decade |
| Length | Each minute |
| Date added | None. The game does not save the date |

- **F-31:** The bar beside the list shows the position, and can be dragged or clicked. While it is dragged, it names the section.
- **F-18:** Order and filters are remembered between sessions, and so is the last song. The search text is not.

### Several charts of one song

- **F-19:** Songs with the same artist and title are **one entry** in the list, according to the rule of [RES-013](../../research/findings/RES-013-format-coverage-and-matching.md#recommendation):

| Compared | Rule |
| --- | --- |
| Artist and title | Equal, ignoring case, accents, and punctuation. Text in brackets counts, so "(Live)" stays apart |
| Length | At most two seconds apart. If one of them is an estimate, the length is not compared |
| Artist or title missing | Never grouped |

- **F-20:** The entry says how many charts there are. Search and filters find it if one of its charts fits, and then only the fitting ones are offered. The chart that was there first gives the entry its text.
- **F-21:** Nothing is merged in the library. The player can switch grouping off among the options.

### Choosing what to play

- **F-22:** Choosing a song opens the choice of **chart** (if there are several, with charter and length), **instrument,** and **difficulty,** each with its number of notes and its intensity. Keys, the wheel, and a click work as in the song list. Only what exists is offered. The result is one song, instrument, and difficulty.
- **F-23:** The last instrument and difficulty are chosen already, also in the next session. If the song lacks that difficulty, the nearest easier one is chosen, then the nearest harder one.
- **F-24:** **Until gameplay exists,** the last step checks the song: it opens chart and audio through the library and says whether both are ready, and that it cannot be played yet (D-2). Notices about the chart are shown there. [SPEC-009](SPEC-009-playing-a-song.md), F-1, has replaced this: the last step now plays the song.

### Instruments, best score, and preview

Asked for by the owner on 2026-12-30, so that the page is close to what players know from YARG and Clone Hero.

- **F-25: Icons:** each playable instrument has a round icon with a close view of a headstock, always in the same place. Those that the song does not have are faint, and screen readers leave them out. The icons are one like a V with six tuners for the lead guitar, a wide one with six for the other guitars, and one of a bass with four. Rhythm and co-op guitar carry a mark that sets them apart. Every icon has a name for screen readers, and the name
  is also shown where the instrument is chosen. The icons are our own drawings. **Only instruments that the game can play have one.**
- **F-26: Best score:** score and five stars have their place in the details and in the choice of the part. Until scoring exists, it says "Not played yet" beside empty stars. The game never shows an invented value.
- **F-27: Preview:** when the list has rested on a song for 0.6 seconds, its audio plays, all files together except the crowd. It fades in and out within 1.25 seconds, and repeats. These values and the times are those of [YARG](../../research/findings/RES-015-player-aids-in-reference-games.md#preview-in-the-song-list), which the owner asked to consider. Moving on, leaving the screen, or hiding the page stops it.

| | Rule |
| --- | --- |
| Begins at | `preview_start_time` of `song.ini`, or `PreviewStart` of a `.chart`. If only the end is known, 30 seconds before it. If neither is, or they do not fit the song, at 20 seconds. A song shorter than 50 seconds plays its middle 30, and one shorter than 30 all of it |
| Ends at | `preview_end_time` or `PreviewEnd`. Otherwise after 30 seconds, and never after the end of the song |
| A file named `preview` | It is played instead, from its beginning |
| Song that cannot be opened now, or audio that cannot be played | Silence. The details say why, as in F-12, and no message interrupts the player |

- **F-28:** The preview can be switched off among the options, and the game remembers it. It is on at first. Its volume is lower than that of a song, and fixed until there is a setting (FR-032).
- **F-29:** The times of the preview are facts that the library reads and saves, together with the intensities of F-9.

### Music in the main menu

- **F-38: Music:** while the main menu is shown, whole songs play one after the other from their beginning, without the crowd. Each is chosen at random among all songs that can be played and opened now, and never the same twice in a row unless there is only one. This is how [YARG](../../research/findings/RES-015-player-aids-in-reference-games.md#music-in-the-main-menu)
  does it. Audio that cannot be played is passed. Leaving the menu ends the music, and hiding the page pauses it. It is quieter than a preview, and its volume is fixed until there is a setting (FR-032).
- **F-39: Player:** the bar at the bottom shows title and artist, with "Pause" or "Play" and "Another song", also on the keys P and N. The game remembers a pause. Then the next session opens no audio until the player goes on. Before the first press on the page, browsers allow no sound, and the player shows "Play". Without a song to play, the
  bar shows the number of songs instead. That is the case in Firefox and Safari after a restart, until a folder is added again.
- **F-40: Show song:** the title, and the key S, open the song list at the song that plays. A filter that hides it is taken away, and its section is opened.

### The library screen

- **F-32:** Songs are listed in columns: title, artist, length, and for each instrument of the library the difficulties, each in its own place. The order, the sections, the search, and the filters are those of the song list. Songs that cannot be played, questions about copies, and
  removed songs each have a view of their own.
- **F-33:** A folder that the browser can open by itself has **"Rescan"**. In every browser, "Add it again" opens the folder dialog, and the game recognizes the folder. Firefox and Safari cannot open a folder without the player
  ([RES-004](../../research/findings/RES-004-library-access.md#ways-to-reach-a-folder)), so they offer only the second.

## Non-functional requirements

- **N-1, size:** everything works with 5,000 songs (NFR-206). Only visible rows are drawn (ADR-0003).
- **N-2, speed:** with 5,000 songs, a key press in the list, a letter in the search, and a new order show their result within 100 ms on the typical PC. While scrolling, the screen keeps the frame rate of the display, at least 60 per second. (100 ms is an assumption, as in SPEC-007.)
- **N-3, readability:** text has a contrast of at least 4.5 to 1 against the brightest point of the background. Songs far from the chosen one may be fainter.
- **N-4, sizes:** it works from 1280×720 to 2560×1440, and stays usable, though not pretty, in a smaller window or with text enlarged to 200%.
- **N-9, files:** moving quickly through the list opens no file. Audio of earlier songs is released, and pictures beyond the last 60.
- **N-5, borders:** search, order, filters, and groups are rules in `library`, without a page. The background belongs to `rendering`. `ui` gets both from `app`.
- **N-6, screen readers:** the list tells the chosen song and its position. What a filter leaves is announced.
- **N-7, privacy:** search text and titles never reach the log, the address, or the title of the window.
- **N-8, updates:** saved libraries are kept. Songs from before F-9 have no intensity and no times for the preview until they are read again, which happens by itself where the game can open them.

## User scenarios

1. A player with 300 songs types part of an artist's name, moves down twice, and sees the song with its instruments.
2. A player looks for bass on Expert, sorted by length, and finds the same order the next day.
3. A song exists in three versions by different charters. The list shows it once, and the player chooses the version afterwards.
4. In Safari after a restart, the songs are listed, and the chosen one says that its folder has to be added again.

## Acceptance criteria

- **AC-1:** Given each screen, then every action of F-4 does what the table says with the keyboard alone, and with the mouse where F-7 names it. Back, also by the browser's button, returns to the screen before.
- **AC-2:** Given an empty library, then "Songs" leads to adding music. Given a drop on each screen, then the songs are added.
- **AC-3:** Given a library with every combination of missing facts, then the details show what F-8 to F-10 say, with intensities for `-1`, 0, 6, 7, text, and none.
- **AC-4:** Given a list of titles and searches with accents, case, punctuation, several words, and other scripts, then exactly the songs written by hand are found.
- **AC-5:** Given songs with equal and missing values, then each order of F-15 equals the one written by hand, in both directions, and F-16 jumps to the right songs.
- **AC-6:** Given each filter, alone and combined with others and with a search, then exactly the expected songs are left, and the screen names the number and the way back.
- **AC-7:** Given a reload, then order, filters, song, instrument, and difficulty are as before, and the search is empty. Given saved values that no longer fit, then the defaults are used.
- **AC-8:** Given pairs of songs for each row of F-19 and just beside its limits, then they are grouped or not as written. Given a filter that fits one chart of a group, then only that one is offered. Given grouping switched off, then all are listed.
- **AC-9:** Given songs with different parts, then only existing ones are offered, and the choice made beforehand follows F-23.
- **AC-10:** Given a song that can be opened, one whose files are gone, and one whose folder is closed, then the last step says for each what F-12 and F-24 require.
- **AC-11:** Given a scan that adds, removes, and changes songs while the list is open, then F-13 holds.
- **AC-12:** Given 5,000 songs, then N-1 and N-2 hold in Edge and Firefox on the typical PC. The times are recorded.
- **AC-13:** Given reduced motion, then nothing slides, flows, or glides. Given 60 seconds of the background, then N-3 holds.
- **AC-14:** Given a marker text in every fact and in the search, then it is in no log, address, or window title, and nothing is sent. Given markup in a title, then it is shown as text.
- **AC-15:** Given data saved by the version before, then all songs are still there, and intensities appear after the next scan.
- **AC-16:** Given the sizes of N-4, then nothing is cut off or overlaps, and every control can be reached.
- **AC-19:** Given songs with each kind of picture, in a folder and in an `.sng`, a damaged one, one of the wrong type, and none, then the picture or the drawn cover appears. Given a quick walk through 100 songs, then no picture and no audio was opened for those that were passed.
- **AC-20:** Given songs with every combination of instruments, then exactly their icons are bright and have a name, and there is none for drums. Given no scores, then only F-26 is shown.
- **AC-21:** Given songs with each row of F-27, then the preview begins and ends where the table says, and stops as described. Given it switched off, then nothing plays, also after a reload.
- **AC-22:** Given the preview of a song with several files in Safari, Edge, and Firefox, then it sounds right to the owner.
- **AC-23:** Given each address of F-5, an unknown one, and a reload, then the right screen appears, and back leads to the main menu.
- **AC-24:** Given songs with titles of each kind in F-30, then the sections have the names, order, and numbers written by hand. Given a closed one, then its songs are gone until it is opened, except from a search.
- **AC-25:** Given a drag of the bar, also beyond its ends, then the list follows, names the section, and no text is selected.
- **AC-26:** Given the library screen with 5,000 songs, then a song is found with the search, only visible rows are drawn, and a scan again is offered as F-33 says.
- **AC-27:** Given songs with every fact, with none, and with a folder that is not open, then each part of the details has the same place and height.
- **AC-28:** Given songs with and without a picture and the line of a section, then the backdrop shows what F-34 says.
- **AC-29:** Given a list of names, then every key and click of F-35 does what it says, and nothing is chosen by only looking.
- **AC-30:** Given both screens, then the filters close as F-36 says without leaving the screen, and everything in the line of the search has the same height.
- **AC-31:** Given songs of which some cannot be played or opened now, then the main menu plays only the others, as F-38 says, and it stops with the menu.
- **AC-32:** Given a pause, then it holds after a reload, and no audio is opened. Given no song to play, then there is no player and its keys do nothing.
- **AC-33:** Given a song that a filter or a closed section hides, then F-40 shows it.
- **AC-17:** The owner accepts how the screens look and feel, on the typical PC and the MacBook (NFR-509).
- **AC-18:** Given the MacBook, then the song list holds 60 frames per second in Safari and Chrome, in full screen.

## Edge cases

| Case | Behavior |
| --- | --- |
| One song, or none that can be played | The list works with one. With none, it explains why and leads to the library |
| Thousands of songs with the same title | They are ordered by artist, then by the order in which they were added |
| Very long titles, or scripts that run from right to left | They keep their own direction, and never push other parts away |
| A title of only punctuation | It is found by its artist and never grouped |
| Three charts where the first and the last are more than two seconds apart | Each is compared with the first of its group, so the result does not depend on chance |
| No WebGL, or the graphics card resets | The background is a still gray, and the menus go on working |
| An album picture of enormous size | It is shown small. If the browser cannot decode it, the drawn cover appears |
| The browser refuses sound before the first click or key press | The preview begins with the next song |
| The song is removed while its parts are chosen | Back to the list, with a message |

## Dependencies

- SPEC-002 for saved settings and messages, SPEC-006 for charts, and SPEC-007 for the library. **No new package.**

## Testing strategy

| Criterion | Test level or manual check |
| --- | --- |
| AC-4 to AC-6, AC-8, AC-9, AC-24 | The rules in Node.js, with lists written by hand |
| AC-1 to AC-3, AC-7, AC-10, AC-11, AC-13 to AC-16, AC-19 to AC-21, AC-23 to AC-33 | Chromium, and the main path also as a smoke test in Chromium and Firefox. The agent also looks at pictures of each size |
| AC-12 | Agent, in the installed Edge and Firefox on the typical PC, with a generated library |
| AC-17 | **Manual, by the owner.** It is a judgment. The first look comes early, before the details are finished |
| AC-18, AC-22 | **Manual, by the owner,** in the round that is [saved for later](../../development/milestones.md#manual-checks-saved-for-later). Automation does not reach the MacBook, and cannot judge sound |

## Open questions

### Decided by the owner

On 2026-12-30, with the approval of this specification:

| | Question | Decision | Why, and the alternative |
| --- | --- | --- | --- |
| D-1 | Build it now, before M5 is complete? | **Yes,** limited to this specification | Only manual checks keep M5 open. Alternative: do the manual round first |
| D-2 | What happens after the choice, while songs cannot be played yet? | **The game checks the song** and says whether chart and audio are ready | It is honest, and tests the way that gameplay will use. Alternative: wait with this screen until gameplay exists |
| D-3 | Do guitar and controller work in the menus from the start? | **No, they come with the specification of input** | Reading and assigning devices is a large part of its own (ADR-0012), and the menus are ready for it (F-4). Alternative: specify input first, and build the setlist afterwards |
| D-4 | Album pictures and a preview of the song? | **Both now,** the preview as the last part, so that it cannot delay the list | The owner asked for a page close to YARG and Clone Hero. The picture is a small addition: the library knows the file already. The preview is the larger one ([cost](#cost-of-pictures-and-previews)). In Firefox and Safari, both are missing until the folder is added again. Alternatives: only the pictures, or none |
| D-5 | Which typeface? | **The fonts of the computer for now.** Then I bring two or three free ones, shown in these screens (G4) | The choice is easier in the real screens. Until then, the menus look a little different on each computer. Alternative: choose first. **Chosen on 2026-12-31:** League Gothic, Sofia Sans Condensed, and JetBrains Mono for keys |
| D-6 | Do several charts of one song appear as one entry? | **Yes,** and it can be switched off | It is FR-018. Your samples form five groups with 11 songs, all of equal length. Alternative: list each chart by itself |

### Cost of pictures and previews

| | Album picture | Preview |
| --- | --- | --- |
| In the owner's 133 samples with a `song.ini` | 125 have one, of 410 KB in the middle and 756 KB at most | 109 say where it begins, 78 have more than one audio file, and none has a file for it |
| What exists | The library saves the file's name, size, and date. The [headers](../../decisions/0015-serving-and-privacy.md) allow local pictures and sound | The player of [SPEC-003](SPEC-003-audio-subsystem.md) keeps files together, but always decodes from the beginning of a file |
| What is new | Opening one file, also from an `.sng`, and showing it | Two more saved facts, a way to begin in the middle, fades, and stopping in every case |
| Risk | Low | Medium: starting late, and files that drift apart if the browser's own player is used |

### Technical questions

| Question | Blocks | Who |
| --- | --- | --- |
| Do the grouping rules hold in larger libraries, with live versions and covers? | Nothing. The player can switch grouping off | Owner, when a larger library is at hand |
| Does the preview use the browser's own player, or the one of SPEC-003? | Nothing | Answered: [the one of SPEC-003](#how-the-preview-plays), which can now begin at a later place |
| How many songs have an intensity? | Nothing. In the owner's samples, 53 of 133 `song.ini` files have one for the lead guitar | Answered |

## Implementation plan

The look and behavior come from [SPK-017](../../../prototypes/SPK-017-moving-interface/). Its code is at the tag `spikes-final`, evaluated as the [quality standard](../../development/code-quality.md#bringing-existing-code-to-src) asks:

| Part of the prototype | Outcome | Why |
| --- | --- | --- |
| Shader of the background (`liquid.mjs`) | Rewritten as `src/rendering/menu-background.ts`, with the same way of folding noise | It is limited in brightness now, comes back after a reset of the graphics card, and is drawn small |
| Menus and list (`menu.mjs`) | Rewritten in `src/ui/` | It kept every song on the page, knew only its own made-up songs, and nothing for screen readers |
| Colors, slant, and sizes (`theme.mjs`, `index.html`) | Kept as values in `src/ui/menus.css` | The owner chose this look. The rules are in the [guide to the menus](../../vision/menu-guide.md) |

**State on 2026-12-31:** everything is built. The criteria that only the owner can judge are open: AC-17, AC-18, and AC-22.

**First measurement (2026-12-30):** 5,000 synthetic songs in the installed browsers on the typical PC, without a visible window, by `node scripts/windows/check-library.mjs`, which had another name then. Each value is the time from the input to the next frame after the list changed, measured once:

| | Edge | Firefox |
| --- | --- | --- |
| Five keys, among them a jump, the start, and the end | 7 to 23 ms | 4 to 9 ms |
| Three letters in the search, and clearing it | 5 to 14 ms | 6 to 32 ms |
| Three new orders | 19 to 34 ms | 45 to 56 ms |

These are below the 100 ms of N-2. An earlier version of the script took 141 to 144 ms for a jump to the end, and in the next run for the first new order. The cause was not looked into.

**Second measurement (2026-12-31),** by the same script, with a picture for each song and the finished screens. Keys, search, and orders took 3 to 57 ms, so the first half of N-2 holds. The frames of the list, on a display with 180 Hz, over 6 seconds each:

| | Edge | Firefox |
| --- | --- | --- |
| At rest, for 3 seconds | 180 per second, longest 6 ms, 0 above 17 ms | 180 per second, longest 6 ms, 0 above 17 ms |
| An arrow key held down | 178 per second, longest 22 ms, 1 above 17 ms | 164 per second, longest 233 ms, 3 above 17 ms |
| The wheel | 179 per second, longest 28 ms, 2 above 17 ms | 179 per second, longest 11 ms, 0 above 17 ms |
| A stop at every song, with its picture and the backdrop | 178 per second, longest 28 ms, 1 above 17 ms | 109 per second, longest 22 ms, 5 above 17 ms |

- **On average, both stay above 60 per second.** Firefox does not reach the 180 of this display while the backdrop changes.
- **One pause of 233 ms** came in Firefox while the key was held, and one of 178 ms in the run before. The cause is not known. That run began right after 5,000 songs had been added.
- **The backdrop is drawn blurred once.** At first the page blurred it, which left Firefox only 38 frames per second at the stops.
- The window was not visible, and the MacBook is not measured (AC-18).

### How the preview plays

**Verified on 2026-12-31,** in the installed Edge and Firefox on the typical PC, without a visible window: eight copies of one synthetic file of 240 seconds played together, as Opus and as MP3. All times are from the request to the sound.

| | Start | Together |
| --- | --- | --- |
| The browser's own player (`<audio>`), at 60 seconds | 20 to 157 ms | Exactly in Edge, and with Opus in Firefox. **In Firefox, one of eight MP3 files was 78 to 131 ms late** in both runs, which is heard as an echo |
| The player of SPEC-003, decoding from the beginning, at 60 seconds | 1.2 s with Opus, 8.5 s with MP3 (Edge) | Exactly, by design |
| **Chosen:** the player of SPEC-003, which now begins shortly before the place, at 60 and at 180 seconds | 0.4 to 0.9 s, with the fade | Exactly. A test compares every sound with its place |

The first row was measured without the time to find and open the files. The third holds everything after opening them. While it loads, the longest pause between two frames was below 10 ms, except in the first preview of a page: 126 ms in Edge and 48 ms in Firefox.
Safari was not measured (AC-22). It starts sound only in a click or key press, so the first one anywhere on the page prepares the output.

Order: rules for search, order, filters, and groups; intensity in the library; the screens and menu actions; the song list; the background; pictures, icons, and the place of the score; **a first look by the owner;** choosing the part; the preview; measurement; review.

For an `.sng` file, the page itself unmasks the audio before that. A test in Node.js on the typical PC took 3 to 6 ms for 4 MB, and about 30 ms before this was improved. It has not been measured in a browser.

### How the menu music plays

**Verified on 2026-12-31,** in the installed Edge and Firefox on the typical PC, without a visible window: with twelve short synthetic songs, the main menu began to play after the first click, and went on to another song each time. In 14 seconds with five songs, Edge drew 177 frames per second and Firefox 179. The longest pause between two frames was 239 ms in Edge and 44 ms in
Firefox. When it came was not recorded. How it sounds was not judged, and Safari was not checked.

## Change log

| Date | Change | Approval |
| --- | --- | --- |
| 2026-12-31 | Music in the main menu, with a player (F-38 to F-40). AC-31 to AC-33 cover it. "The game is ready" makes room for it | Asked for and approved by the owner |
| 2026-12-31 | The mouse wheel moves through the parts of F-22, and pointing at one marks it. In the chosen row, the icon and its ring have inverted colors (F-25) | Asked for by the owner |
| 2026-12-31 | Choosing the part, the last step, and the preview are built. The preview uses the player of SPEC-003 | Within the approval |
| 2026-12-31 | Typefaces of our own (F-37). A smoke test covers them | Chosen by the owner (D-5) |
| 2026-12-31 | Our own list of names and switch (F-35), and filters of dark glass that close from inside (F-36). AC-29 and AC-30 cover them | Asked for by the owner |
| 2026-12-31 | Fixed places in the details, without title and artist (F-8). The picture as a backdrop (F-34). The notice about a closed folder lies on the cover (F-12). Icons of the lead guitar and the bass drawn again (F-25). AC-27 and AC-28 cover them, and AC-20 now expects faint icons | Asked for by the owner |
| 2026-12-30 | Written | |
| 2026-12-30 | Album pictures, icons, best score, and preview added after the owner's first reading | |
| 2026-12-30 | Approved | Owner |
| 2026-12-30 | After the first look: sections (F-30), a bar that can be dragged (F-31), the library in columns with search (F-32), scanning again (F-33), an address for each screen (F-5), kept pictures (F-11), new icons, and intensity as a ring (F-9, F-25). AC-23 to AC-26 cover them | Asked for by the owner |
| 2026-12-30 | The preview follows the times of YARG instead of our assumptions (F-27) | Asked for by the owner |
