# SPEC-008: Setlist and song selection

- **Status:** In review
- **Requirements:** FR-005, FR-007, FR-018, FR-022, NFR-402, NFR-509. In part: FR-027, NFR-206, NFR-403, NFR-504 (see [out of scope](#out-of-scope))
- **Related ADRs:** Accepted: [0003](../../decisions/0003-preact-for-menus.md), [0005](../../decisions/0005-component-boundaries.md), [0012](../../decisions/0012-input.md), [0014](../../decisions/0014-local-storage.md), [0017](../../decisions/0017-rendering.md)
- **Approved:** Not yet

## Objective

The [library](SPEC-007-local-library.md) knows the player's songs, but shows them on a plain page. Players need to find a song among hundreds, and choose what to play in it, on screens that feel like a game.

This specification turns the owner's [choice of menus](../../vision/visual-direction.md#choosing-with-prototypes) into the main menu, the song list, and the choice of chart, instrument, and difficulty. It covers steps 3 and 4 of the
[roadmap](../../development/roadmap.md#phase-6-incremental-feature-development).

## Scope

- The main menu, and moving between the screens
- The song list: details of the chosen song, search, sorting, filters, and groups of charts for one song
- Choosing chart, instrument, and difficulty
- The library page of SPEC-007 as a screen of its own, in the same look
- The moving background, and a short guide to colors, text, buttons, and focus for later menus

## Out of scope

| Topic | Belongs to | How it fits in later |
| --- | --- | --- |
| Playing the song | Gameplay | It receives the song, instrument, and difficulty that were chosen (F-22) |
| Guitar and controller in the menus (FR-027) | The specification of input (D-3) | Every screen reacts to the same few menu actions, whatever device they come from (F-4) |
| Best scores in the list | Scoring | They belong to the hash of the chart. The place for them is known from the prototype |
| Settings, calibration, and pause | Their own specifications | Each is one more screen |
| Typefaces of our own | A request of its own (G4, D-5) | The guide names one place where they are set |
| Album pictures and previews | Proposed as FR-038 (D-4) | The drawn cover has the place of the picture |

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
- **F-5:** The back button of the browser goes back one screen. The address never contains anything about a song.
- **F-6:** Messages of the game appear on every screen, and progress of the library too, in short form.

### The song list

- **F-7:** It lists every song that the library lists and that can be played. The chosen song is large and in the middle, and the list moves under it. It shows its position, such as "Song 12 of 300". The mouse wheel and a click choose a song as well.
- **F-8:** Beside it are the details of the chosen song: title, artist, album, year, genre, charter, length, and its instruments. Unknown values are left out. An estimated length says so.
- **F-9:** **Intensity:** for each instrument, how hard its chart is according to `song.ini` (`diff_guitar` and the others for our instruments), from 0 to 6. `-1`, a missing, or an unreadable value shows nothing. A value above 6 counts as 6. The library reads and saves it as one more fact.
- **F-10:** A long title slides after half a second, and stands still with reduced motion. Then it is shown completely in the details.
- **F-11:** The cover is drawn from the identity of the chart, so a song always has the same one.
- **F-12:** A song that cannot be opened now stays in the list, looks different, and says why and what to do. Songs with a problem, and questions about copies, stay on the library screen. The list says how many there are.
- **F-13:** While the library changes, the chosen song stays chosen. If it is gone, the nearest one takes its place.

### Search, sorting, and filters

- **F-14: Search** looks in title, artist, album, genre, and charter. Every word that was typed must be in one of them, also as a part of a word. Case, accents, and punctuation do not matter. Results appear while typing, in the current order.
- **F-15: Sorting** by title, artist, album, year, length, or date added, in both directions. Numbers in titles count as numbers, and case and accents do not matter. Songs without the value come last. Equal ones are ordered by artist and title. The default is title.
- **F-16: Jumping:** left and right go to the next or previous first letter, artist, album, year, or minute, depending on the order.
- **F-17: Filters:** instrument, difficulty, genre, and "can be played now". Instrument and difficulty together mean that this very part exists. Search and filters combine. The screen always says that a filter is active, how many songs it leaves, and offers to remove it. No result
  is said in words, with the same offer.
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

- **F-22:** Choosing a song opens the choice of **chart** (if there are several, with charter and length), **instrument,** and **difficulty,** each with its number of notes and its intensity. Only what exists is offered. The result is one song, instrument, and difficulty.
- **F-23:** The last instrument and difficulty are chosen already, also in the next session. If the song lacks that difficulty, the nearest easier one is chosen, then the nearest harder one.
- **F-24:** **Until gameplay exists,** the last step checks the song: it opens chart and audio through the library and says whether both are ready, and that it cannot be played yet (D-2). Notices about the chart are shown there.

## Non-functional requirements

- **N-1, size:** everything works with 5,000 songs (NFR-206). Only visible rows are drawn (ADR-0003).
- **N-2, speed:** with 5,000 songs, a key press in the list, a letter in the search, and a new order show their result within 100 ms on the typical PC. While scrolling, the screen keeps the frame rate of the display, at least 60 per second. (100 ms is an assumption, as in SPEC-007.)
- **N-3, readability:** text has a contrast of at least 4.5 to 1 against the brightest point of the background. Songs far from the chosen one may be fainter.
- **N-4, sizes:** it works from 1280×720 to 2560×1440, and stays usable, though not pretty, in a smaller window or with text enlarged to 200%.
- **N-5, borders:** search, order, filters, and groups are rules in `library`, without a page. The background belongs to `rendering`. `ui` gets both from `app`.
- **N-6, screen readers:** the list tells the chosen song and its position. What a filter leaves is announced.
- **N-7, privacy:** search text and titles never reach the log, the address, or the title of the window.
- **N-8, updates:** saved libraries are kept. Songs from before F-9 have no intensity until they are read again, which happens by itself where the game can open them.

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
| The song is removed while its parts are chosen | Back to the list, with a message |

## Dependencies

- SPEC-002 for saved settings and messages, SPEC-006 for charts, and SPEC-007 for the library. **No new package.**
- FR-038 is only proposed. Nothing here needs it.

## Testing strategy

| Criterion | Test level or manual check |
| --- | --- |
| AC-4 to AC-6, AC-8, AC-9 | The rules in Node.js, with lists written by hand |
| AC-1 to AC-3, AC-7, AC-10, AC-11, AC-13 to AC-16 | Chromium, and the main path also as a smoke test in Chromium and Firefox. The agent also looks at pictures of each size |
| AC-12 | Agent, in the installed Edge and Firefox on the typical PC, with a generated library |
| AC-17 | **Manual, by the owner.** It is a judgment. The first look comes early, before the details are finished |
| AC-18 | **Manual, by the owner,** in the round that is [saved for later](../../development/milestones.md#manual-checks-saved-for-later). Automation does not reach the MacBook |

## Open questions

### For the owner

| | Question | Recommendation | Why, and the alternative |
| --- | --- | --- | --- |
| D-1 | Build it now, before M5 is complete? | **Yes,** limited to this specification | Only manual checks keep M5 open. Alternative: do the manual round first |
| D-2 | What happens after the choice, while songs cannot be played yet? | **The game checks the song** and says whether chart and audio are ready | It is honest, and tests the way that gameplay will use. Alternative: wait with this screen until gameplay exists |
| D-3 | Do guitar and controller work in the menus from the start? | **No, they come with the specification of input** | Reading and assigning devices is a large part of its own (ADR-0012), and the menus are ready for it (F-4). Alternative: specify input first, and build the setlist afterwards |
| D-4 | Album pictures and a preview of the song? | **Not now.** Record both as the proposed requirement FR-038 | They read more files, and in Firefox and Safari they are missing until the folder is added again. Alternative: include the pictures here |
| D-5 | Which typeface? | **The fonts of the computer for now.** Then I bring two or three free ones, shown in these screens (G4) | The choice is easier in the real screens. Until then, the menus look a little different on each computer. Alternative: choose first |
| D-6 | Do several charts of one song appear as one entry? | **Yes,** and it can be switched off | It is FR-018. Your samples form five groups with 11 songs, all of equal length. Alternative: list each chart by itself |

### Technical questions

| Question | Blocks | Who |
| --- | --- | --- |
| Do the grouping rules hold in larger libraries, with live versions and covers? | Nothing. The player can switch grouping off | Owner, when a larger library is at hand |
| How many songs have an intensity? | Nothing. In the owner's samples, 53 of 133 `song.ini` files have one for the lead guitar | Answered |

## Implementation plan

To be written after approval, with the evaluation of the prototype's code that the [quality standard](../../development/code-quality.md#bringing-existing-code-to-src) asks for. The prototype is disposable code, so the expected outcome is to rewrite it from its look and behavior.

Order: rules for search, order, filters, and groups; intensity in the library; the screens and menu actions; the song list; the background; **a first look by the owner;** choosing the part; measurement; review.

## Change log

| Date | Change | Approval |
| --- | --- | --- |
| 2026-12-30 | Written | |
