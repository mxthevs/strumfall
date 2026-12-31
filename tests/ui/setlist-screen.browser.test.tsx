import { render } from "preact";
import { useState } from "preact/hooks";
import "../../src/app/style.css";
import { afterEach, beforeAll, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { createSongPictures } from "../../src/app/song-pictures";
import type { LibraryState } from "../../src/library/library";
import { type SetlistView, STANDARD_CHOICE, STANDARD_VIEW } from "../../src/library/setlist-view";
import type { Song } from "../../src/library/song";
import { STANDARD_PLAY_SETTINGS } from "../../src/settings/play-settings";
import { SetlistScreen } from "../../src/ui/setlist-screen";
import type { CheckSong } from "../../src/ui/song-check";
import { useClosedSections } from "../../src/ui/use-song-lines";
import { aSong } from "../library/a-song";
import "../../src/app/style.css";
import { aControlsView } from "./a-controls-view";

beforeAll(() => page.viewport(1280, 720)); // The smallest size with the list and the details side by side
afterEach(() => render(null, document.body));

const LEAD = { instrument: "lead", difficulty: "expert", notes: 9 } as const;
const BASS = { instrument: "bass", difficulty: "easy", notes: 5 } as const;
const three = () => ["Alpha", "Beta", "Gamma"].map((title, order) => aSong(title, { title, order, parts: [LEAD] }));

type Shown = {
  songs?: readonly Song[];
  access?: LibraryState["folders"][number]["access"];
  picture?: Blob | null;
  isLoaded?: boolean;
  view?: Partial<SetlistView>;
};

function show({ songs = three(), access = "open", picture = null, isLoaded = true, view: first = {} }: Shown = {}) {
  const loadPicture = vi.fn(async (_: string) => picture);
  const pictures = createSongPictures(loadPicture);
  const back = vi.fn();
  const openLibrary = vi.fn();
  const previews = { play: vi.fn<(songId: string) => void>(), stop: vi.fn() };
  const play = vi.fn();
  const checkSong = vi.fn<CheckSong>(async () => {
    return { files: 2, unknownFiles: 0, notices: ["It also has drums."], play };
  });
  const preparation = {
    checkSong,
    controls: aControlsView(),
    settings: STANDARD_PLAY_SETTINGS,
    changeSettings: vi.fn(),
  };
  const folders = songs.length
    ? [
        {
          folder: { id: "f", name: "f", isLoose: false, handles: [], isMissing: false },
          songs: 1,
          access,
          result: null,
        },
      ]
    : [];
  let showSong: (songId: string) => void = () => {};
  const Screen = ({ listed }: { listed: readonly Song[] }) => {
    const [view, setView] = useState({ ...STANDARD_VIEW, ...first });
    const [choice, setChoice] = useState(STANDARD_CHOICE);
    const [isChoosing, setIsChoosing] = useState(false);
    const [songToShow, setSongToShow] = useState<string | null>(null);
    showSong = (songId) => {
      setChoice((before) => ({ ...before, songId }));
      setSongToShow(songId);
    };
    const sections = useClosedSections();
    const choose = () => setIsChoosing(true);
    const goBack = () => (isChoosing ? setIsChoosing(false) : back());
    const library = { isLoaded, folders, listing: { listed: [...listed], questions: [], removed: [] } };
    return (
      <SetlistScreen
        {...{ library, view, choice, sections, pictures, previews, isChoosing, choose, preparation, openLibrary }}
        back={goBack}
        songToShow={songToShow}
        onShown={() => setSongToShow(null)}
        changeView={(change) => setView((before) => ({ ...before, ...change }))}
        changeChoice={(change) => setChoice((before) => ({ ...before, ...change }))}
      />
    );
  };
  const draw = (listed: readonly Song[]) => render(<Screen listed={listed} />, document.body);
  draw(songs);
  return {
    showSong: (songId: string) => showSong(songId),
    loadPicture,
    pictures,
    previews,
    back,
    openLibrary,
    checkSong,
    play,
    draw,
  };
}
const list = () => page.getByRole("listbox", { name: "Songs" });
const rows = () => list().getByRole("option");
const chosen = () => list().getByRole("option", { selected: true });
const place = () => page.getByRole("status");
const details = () => page.getByRole("region", { name: "The chosen song" });

test("moves with the keyboard, and names the chosen song (AC-1, AC-3)", async () => {
  show();
  await expect.element(list()).toHaveFocus();
  await expect.element(place()).toMatchTextContent("Song 1 of 3");
  for (const [key, at] of [
    ["{ArrowDown}{ArrowDown}", 2], // Past the line of "B"
    ["{End}", 3],
    ["{ArrowDown}", 3],
    ["{Home}", 1],
    ["{ArrowRight}", 2],
    ["{ArrowRight}", 3],
    ["{ArrowLeft}", 2],
    ["{PageDown}", 3],
  ] as const) {
    await userEvent.keyboard(key);
    await expect.element(place()).toMatchTextContent(`Song ${at} of 3`);
  }
  await expect.element(chosen()).toMatchTextContent("Gamma");
  expect(list().element().getAttribute("aria-activedescendant")).toBe(chosen().element().id);
});

test("a click and the wheel choose as well (AC-3)", async () => {
  show();
  await page.getByRole("option", { name: /Beta/ }).click();
  await expect.element(place()).toMatchTextContent("Song 2 of 3");
  // Preact begins listening shortly after it has drawn, but the click above needed that already
  list()
    .element()
    .dispatchEvent(new WheelEvent("wheel", { deltaY: 100, bubbles: true, cancelable: true }));
  await expect.element(place()).toMatchTextContent("G: 1 song");
});

test("a section closes and opens with a click and the keyboard, and stays closed (AC-24)", async () => {
  const names = ["Alpha", "Apple", "Beta", "10's", "(Hey)"];
  show({ songs: names.map((title, order) => aSong(title, { title, order })) });
  const texts = () => {
    return rows()
      .elements()
      .map((row) => row.querySelector(".title, .name")?.textContent);
  };
  const all = ["Symbols", "(Hey)", "0-9", "10's", "A", "Alpha", "Apple", "B", "Beta"];
  await expect.poll(texts).toEqual(all);
  await page.getByRole("option", { name: /Closed|Open A 2 songs/ }).click();
  await expect.poll(texts).toEqual(all.filter((text) => !["Alpha", "Apple"].includes(text)));
  await expect.element(place()).toMatchTextContent("A: 2 songs");
  await expect.element(page.getByRole("region", { name: "The chosen section" })).toMatchTextContent("2 songs");
  await userEvent.keyboard("{ArrowDown}{ArrowDown}");
  await expect.element(place()).toMatchTextContent("Song 5 of 5");
  await userEvent.keyboard("{ArrowUp}{ArrowUp}{Enter}{ArrowDown}");
  await expect.element(place()).toMatchTextContent("Song 3 of 5");
  await userEvent.keyboard("{ArrowUp}{Enter}/app");
  await expect.element(chosen()).toMatchTextContent("Apple"); // A search looks into closed sections as well
});

test("the scroll bar follows the mouse, and selects no text (AC-25)", async () => {
  show({ songs: Array.from({ length: 200 }, (_, i) => aSong(`${i}`, { title: `Song ${i}`, order: i })) });
  await expect.element(place()).toMatchTextContent("Song 1 of 200");
  const rail = document.querySelector(".rail") as HTMLElement;
  const { left, top, height } = rail.getBoundingClientRect();
  const point = (type: string, y: number) => {
    const init = { clientX: left + 5, clientY: y, pointerId: 1, button: 0, bubbles: true, cancelable: true };
    return new PointerEvent(type, init);
  };
  rail.setPointerCapture = () => {}; // Only a real pointer can be captured
  rail.dispatchEvent(point("pointerdown", top + height / 2));
  await expect.element(place()).toMatchTextContent(/Song (99|100|101) of 200/);
  await expect.poll(() => document.querySelector(".rail-label")?.textContent).toBe("S");
  rail.dispatchEvent(point("pointermove", top + height * 2));
  await expect.element(place()).toMatchTextContent("Song 200 of 200");
  rail.dispatchEvent(point("lostpointercapture", top));
  await expect.poll(() => document.querySelector(".rail-label")).toBeNull();
  rail.dispatchEvent(point("pointermove", top));
  expect(rail.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true }))).toBe(false);
  await expect.element(place()).toMatchTextContent("Song 200 of 200");
});

test("after a new order with the mouse, the keys move the list again (AC-5)", async () => {
  show();
  const order = page.getByRole("combobox", { name: "Sort by" });
  order.element().dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
  await order.click();
  await page.getByRole("option", { name: "Artist", exact: true }).click();
  await expect.element(list()).toHaveFocus();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(order).toHaveTextContent("Artist");
  (order.element() as HTMLElement).focus();
  await userEvent.keyboard("{Enter}{ArrowDown}{Enter}"); // The player may go on looking
  await expect.element(order).toHaveTextContent("Album");
  await expect.element(order).toHaveFocus();
});

test("a long list has only the rows near the chosen one (N-1)", async () => {
  show({ songs: Array.from({ length: 5000 }, (_, i) => aSong(`${i}`, { title: `Song ${i}`, order: i })) });
  await expect.element(list()).toHaveFocus();
  await userEvent.keyboard("{End}");
  await expect.element(chosen()).toMatchTextContent("Song 4999");
  await expect.element(chosen()).toHaveAttribute("aria-posinset", "5000");
  expect(rows().elements().length).toBeLessThan(30);
});

test("shows what a song says, and that the rest is unknown (AC-3)", async () => {
  const full = { artist: "Band", album: "Record", year: "1999", genre: "Rock", charter: "Someone" };
  show({ songs: [aSong("1", { ...full, parts: [LEAD, BASS], intensities: { lead: 0, bass: 5 } })] });
  await expect.poll(() => details().element().textContent).toMatch(/Record.*Rock.*Chart by.*Someone.*1999.*2:05/);
  await expect.element(page.getByRole("img", { name: "Guitar", exact: true })).toBeVisible();
  await expect.element(page.getByRole("img", { name: "Bass", exact: true })).toBeVisible();
  await expect.element(page.getByRole("img", { name: "Intensity 0 of 6" })).toBeInTheDocument();
  await expect.element(page.getByRole("img", { name: "Intensity 5 of 6" })).toBeInTheDocument();
  await expect.element(details()).toMatchTextContent("Not played yet");
  show({ songs: [aSong("2", { length: null, parts: [LEAD] })] });
  await expect.poll(() => details().element().querySelectorAll("dd.unknown").length).toBe(5);
  expect(details().element().textContent).not.toMatch(/null|undefined/);
  await expect.element(page.getByRole("img", { name: "Bass", exact: true })).not.toBeInTheDocument();
  expect(page.getByRole("img", { name: /Intensity/ }).elements()).toEqual([]);
});

test("a new search right after another keeps the focus and every letter (AC-4)", async () => {
  show();
  await expect.element(list()).toHaveFocus();
  await userEvent.keyboard("/gam");
  await expect.element(chosen()).toMatchTextContent("Gamma");
  const field = page.getByRole("searchbox").element() as HTMLInputElement;
  const press = (key: string) => {
    document.activeElement?.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
  };
  press("Escape"); // Both before the page is drawn again
  press("/");
  await expect.element(place()).toMatchTextContent("of 3");
  await new Promise((done) => requestAnimationFrame(() => setTimeout(done)));
  expect(document.activeElement).toBe(field);
});

test("searches while typing, and shows everything again (AC-4)", async () => {
  const { back } = show();
  await expect.element(list()).toHaveFocus();
  await userEvent.keyboard("/gam");
  await expect.element(page.getByRole("searchbox")).toHaveValue("gam");
  await expect.element(page.getByText(/1 of 3 songs fit/)).toBeVisible();
  await expect.element(chosen()).toMatchTextContent("Gamma");
  await userEvent.keyboard("xyz");
  await expect.element(page.getByText(/No song fits/)).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(list()).toHaveFocus();
  await expect.element(place()).toMatchTextContent("of 3");
  expect(back).not.toHaveBeenCalled();
  await userEvent.keyboard("{Escape}");
  expect(back).toHaveBeenCalledOnce();
});

test("sorts and filters with the options (AC-5, AC-6)", async () => {
  const [first, ...rest] = three();
  show({ songs: [{ ...(first as Song), parts: [BASS] }, ...rest] });
  await page.getByRole("button", { name: "Ascending" }).click();
  await expect.element(rows().nth(1)).toMatchTextContent("Gamma");
  await page.getByRole("button", { name: "Filters" }).click();
  await page.getByRole("combobox", { name: "Instrument" }).click();
  await page.getByRole("option", { name: "Bass", exact: true }).click();
  await expect.element(place()).toMatchTextContent("Song 1 of 1");
  await expect.element(page.getByRole("button", { name: "Filters (on)" })).toBeVisible();
  await page.getByRole("button", { name: "Show all songs" }).click();
  await expect.element(place()).toMatchTextContent("of 3");
});

test("the filters are closed from inside, and the screen stays (AC-30)", async () => {
  const { back } = show();
  const opener = page.getByRole("button", { name: "Filters", exact: true });
  const filters = page.getByRole("group", { name: "Show only songs with" });
  await opener.click();
  await page.getByRole("button", { name: "Close the filters" }).click();
  await expect.element(filters).not.toBeInTheDocument(); // Hidden from everybody
  await expect.element(opener).toHaveFocus();
  await opener.click();
  await page.getByRole("combobox", { name: "Genre" }).click();
  await userEvent.keyboard("{Escape}"); // Only the list of names
  await expect.element(filters).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(filters).not.toBeInTheDocument();
  expect(back).not.toHaveBeenCalled();
});

test("everything in the line of the search has the same height (AC-30)", async () => {
  show();
  await expect.element(list()).toBeVisible();
  const parts = document.querySelectorAll(
    "header > button, .song-options > :is(input, button), .choice-value, .filters > button",
  );
  const inLine = [...parts]
    .filter((part) => !part.closest("#song-filters"))
    .map((part) => part.getBoundingClientRect());
  expect(inLine).toHaveLength(5);
  expect(new Set(inLine.map(({ top, height }) => `${top} ${height}`)).size).toBe(1);
});

test("the chosen song stays while others come and go, and else the nearest is chosen (AC-11)", async () => {
  const songs = three();
  const { draw } = show({ songs });
  await expect.element(list()).toHaveFocus();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(chosen()).toMatchTextContent("Beta");
  const more = [aSong("0", { title: "Aaa", order: 9 }), ...songs];
  draw(more);
  await expect.element(place()).toMatchTextContent("Song 3 of 4");
  await expect.element(chosen()).toMatchTextContent("Beta");
  draw(more.filter(({ title }) => title !== "Beta"));
  await expect.element(chosen()).toMatchTextContent("Gamma");
});

const placesOfDetails = () => {
  return [".cover-place", "dl", ".instruments", ".best-score"].map((part) => {
    const { top, height } = details().element().querySelector(part)?.getBoundingClientRect() ?? new DOMRect();
    return [top, height];
  });
};

test("everything beside the list has its place, whatever the song says (AC-27)", async () => {
  const words = "A very long name that does not fit into the line of a panel that is this narrow";
  const full = {
    album: words,
    year: "1999",
    genre: words,
    charter: words,
    parts: [LEAD, BASS],
    intensities: { bass: 6 },
  };
  show({ songs: [aSong("1", full)] });
  await expect.element(details()).toBeVisible();
  const places = placesOfDetails();
  expect(places.every(([, height]) => height)).toBe(true);
  show({ songs: [aSong("2", { length: null, parts: [LEAD] })] });
  await expect.poll(() => details().element().querySelectorAll("dd.unknown").length).toBe(5);
  expect(placesOfDetails()).toEqual(places);
  await expect.element(list()).toHaveFocus(); // Only now does the new screen listen to keys
  await userEvent.keyboard("/song");
  await expect.element(page.getByText("1 of 1 song fit your search and filters.")).toBeVisible();
  expect(placesOfDetails()).toEqual(places);
  show({ songs: [aSong("1", full)], access: "closed" });
  await expect.element(page.getByRole("button", { name: "Add its folder again to play it" })).toBeVisible();
  expect(placesOfDetails()).toEqual(places);
});

test("songs whose folder is not open say why, and lead to the library (AC-10)", async () => {
  const { loadPicture, openLibrary } = show({ access: "closed" });
  await expect.element(chosen()).toMatchTextContent("Not open");
  await details().getByRole("button", { name: "Add its folder again to play it" }).click();
  expect(openLibrary).toHaveBeenCalledOnce();
  expect(loadPicture).not.toHaveBeenCalled();
});

test("without songs, it leads to the library, and never says so before it knows (AC-2)", async () => {
  show({ songs: [], isLoaded: false });
  await expect.element(page.getByText("Loading your songs...")).toBeVisible();
  const { openLibrary } = show({ songs: [] });
  await expect.element(page.getByText("You have not added any songs yet.")).toBeVisible();
  await page.getByRole("button", { name: "Open the library" }).click();
  expect(openLibrary).toHaveBeenCalledOnce();
});

const WITH_PICTURE = { files: [{ name: "album.png", size: 1, modified: 1 }] };
const pictured = () => three().map((song) => ({ ...song, ...WITH_PICTURE }));
const aPicture = async () => {
  const canvas = Object.assign(document.createElement("canvas"), { width: 4, height: 4 });
  const context = canvas.getContext("2d");
  if (context) context.fillStyle = "white"; // The brightest that a picture can be
  context?.fillRect(0, 0, 4, 4);
  return new Promise<Blob | null>((done) => canvas.toBlob(done));
};
const picture = () => document.querySelector<HTMLImageElement>("img.cover");

test("loads the picture only of the song on which the list rests, and keeps it (AC-19)", async () => {
  const { loadPicture } = show({ songs: pictured(), picture: await aPicture() });
  await expect.element(list()).toHaveFocus();
  loadPicture.mockClear();
  await userEvent.keyboard("{ArrowRight}{ArrowRight}");
  expect(document.querySelector(".cover.loading")).not.toBeNull(); // Not the drawn cover, which would flash
  await vi.waitFor(() => expect(picture()).not.toBeNull());
  const address = picture()?.src;
  expect(loadPicture).toHaveBeenLastCalledWith("Gamma");
  await userEvent.keyboard("{ArrowLeft}");
  await vi.waitFor(() => expect(picture()?.src).not.toBe(address));
  await vi.waitFor(() => expect(picture()).not.toBeNull());
  loadPicture.mockClear();
  await userEvent.keyboard("{ArrowRight}");
  await vi.waitFor(() => expect(picture()?.src).toBe(address));
  expect(loadPicture).not.toHaveBeenCalled();
});

/** The color of each backdrop at its right side, where it is not faded. It is empty until it has been drawn. */
const backdrop = () => {
  return [...document.querySelectorAll<HTMLCanvasElement>(".backdrop canvas:not(.leaving)")].map((canvas) => {
    const [red = 0, green = 0, blue = 0, alpha = 0] = canvas.getContext("2d")?.getImageData(200, 128, 1, 1).data ?? [];
    return { brightest: Math.max(red, green, blue), alpha };
  });
};

test("the picture is also behind the details, and the last one stays until the next is known (AC-28)", async () => {
  const [first, ...rest] = pictured();
  show({ songs: [first as Song, ...rest.map((song) => ({ ...song, files: [] }))], picture: await aPicture() });
  await vi.waitFor(() => expect(backdrop()).toEqual([expect.objectContaining({ alpha: 255 })]));
  const before = backdrop();
  expect(before[0]?.brightest).toBeGreaterThan(0);
  expect(before[0]?.brightest).toBeLessThan(94); // Dark enough for the text, as in the background of the menus (N-3)
  await userEvent.keyboard("{ArrowDown}"); // The line of a section
  await expect.element(page.getByRole("region", { name: "The chosen section" })).toBeVisible();
  expect(backdrop()).toEqual(before);
  await userEvent.keyboard("{ArrowDown}"); // A song that surely has none
  await vi.waitFor(() => expect(backdrop()).toEqual([]));
});

test("a song without a picture has its drawn cover at once, and nothing is opened (AC-19)", async () => {
  const { loadPicture } = show();
  await expect.element(chosen()).toMatchTextContent("Alpha");
  expect(document.querySelector(".cover.drawn")).not.toBeNull();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(chosen()).toMatchTextContent("Beta");
  expect(loadPicture).not.toHaveBeenCalled();
});

test("a picture that cannot be shown leaves the drawn cover (AC-19)", async () => {
  show({ songs: pictured(), picture: new Blob(["not a picture"]) });
  await vi.waitFor(() => expect(document.querySelector(".cover.drawn")).not.toBeNull());
  expect(picture()).toBeNull();
});

test("plays the preview of a song only after a rest, and stops it (AC-21)", async () => {
  const { previews, draw } = show();
  await expect.element(list()).toHaveFocus();
  await userEvent.keyboard("{ArrowRight}{ArrowRight}");
  await expect.poll(() => previews.play.mock.calls).toEqual([["Gamma"]]); // Not the ones that were passed
  const stops = previews.stop.mock.calls.length;
  vi.spyOn(document, "hidden", "get").mockReturnValue(true);
  document.dispatchEvent(new Event("visibilitychange"));
  await expect.poll(() => previews.stop.mock.calls.length).toBe(stops + 1);
  vi.restoreAllMocks();
  document.dispatchEvent(new Event("visibilitychange"));
  await expect.poll(() => previews.play).toHaveBeenCalledTimes(2);
  await page.getByRole("button", { name: "Filters", exact: true }).click();
  await page.getByRole("checkbox", { name: "Play a preview of the chosen song" }).click();
  await expect.poll(() => previews.stop.mock.calls.length).toBe(stops + 2);
  await page.getByRole("checkbox", { name: "Play a preview of the chosen song" }).click();
  await expect.poll(() => previews.play).toHaveBeenCalledTimes(3);
  render(null, document.body);
  await expect.poll(() => previews.stop.mock.calls.length).toBe(stops + 3);
  draw([]);
});

test("nothing is opened for the preview of a song whose folder is not open (AC-21)", async () => {
  const { previews } = show({ access: "closed" });
  await expect.element(list()).toHaveFocus();
  await userEvent.keyboard("{ArrowDown}");
  await new Promise((done) => setTimeout(done, 800)); // Longer than the rest. Nothing tells that nothing comes
  expect(previews.play).not.toHaveBeenCalled();
});

test("a quick walk through many songs opens none of those that were passed (AC-19, AC-21)", async () => {
  const songs = Array.from({ length: 101 }, (_, i) => {
    const files = [{ name: "album.png", size: 1, modified: 1 }];
    return aSong(`${i}`, { title: `Song ${String(i).padStart(3, "0")}`, order: i, files, parts: [LEAD] });
  });
  const { loadPicture, previews } = show({ songs });
  await expect.element(list()).toHaveFocus();
  loadPicture.mockClear();
  for (let i = 0; i < 100; i += 1) {
    list()
      .element()
      .dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true, cancelable: true }));
    await new Promise((done) => requestAnimationFrame(done));
  }
  await expect.element(place()).toMatchTextContent("Song 101 of 101");
  await expect.poll(() => previews.play.mock.calls).toEqual([["100"]]);
  expect(loadPicture.mock.calls).toEqual([["100"]]);
});

test("shows a bright icon with a name for exactly the instruments of a song (AC-20)", async () => {
  const all = ["lead", "coop", "rhythm", "bass"] as const;
  const names = { lead: "Guitar", coop: "Co-op guitar", rhythm: "Rhythm guitar", bass: "Bass" };
  const combinations = Array.from({ length: 15 }, (_, i) => all.filter((_each, bit) => (i + 1) & (1 << bit)));
  const songs = combinations.map((instruments, order) => {
    const parts = instruments.map((instrument) => ({ instrument, difficulty: "easy", notes: 1 }) as const);
    return aSong(`${order}`, { title: `S ${String(order).padStart(2, "0")}`, order, parts });
  });
  show({ songs });
  await expect.element(list()).toHaveFocus();
  for (const [i, instruments] of combinations.entries()) {
    await expect.element(place()).toMatchTextContent(`Song ${i + 1} of 15`);
    const icons = details().getByRole("list", { name: "Instruments" }).getByRole("img");
    expect(icons.elements().map((icon) => icon.getAttribute("aria-label"))).toEqual(
      instruments.map((instrument) => names[instrument]),
    );
    await userEvent.keyboard("{ArrowDown}");
  }
  await expect.element(details()).toMatchTextContent("Not played yet");
});

const pickList = (name: string) => page.getByRole("listbox", { name });
const picked = (name: string) => pickList(name).getByRole("option", { selected: true });
const COOP = { instrument: "coop", difficulty: "hard", notes: 7 } as const;

test("chooses instrument and difficulty with the keyboard, and checks the song (AC-9, AC-10)", async () => {
  const parts = [{ ...LEAD, difficulty: "medium", notes: 4 } as const, LEAD, COOP, BASS];
  const { checkSong, back, play } = show({ songs: [aSong("one", { title: "One", parts })] });
  await expect.element(list()).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await expect.element(pickList("Instrument")).toHaveFocus();
  const names = () => {
    return page
      .getByRole("option")
      .elements()
      .map((option) => option.querySelector(".name")?.textContent);
  };
  expect(names()).toEqual(["Guitar", "Co-op guitar", "Bass"]);
  await expect.element(picked("Instrument")).toMatchTextContent("9 notes on Expert");
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(picked("Instrument")).toMatchTextContent("7 notes on Hard"); // The nearest easier one
  await userEvent.keyboard("{ArrowUp}{Enter}");
  await expect.element(pickList("Difficulty")).toHaveFocus();
  expect(names()).toEqual(["Medium", "Expert"]);
  await expect.element(picked("Difficulty")).toMatchTextContent("Expert");
  await userEvent.keyboard("{ArrowUp}{Enter}");
  await expect.element(page.getByText("Ready, 4 notes")).toBeVisible();
  await expect.element(page.getByText("Ready, 2 files")).toBeVisible();
  await expect.element(page.getByText("It also has drums.")).toBeVisible();
  expect(checkSong.mock.calls).toEqual([["one", { ...parts[0] }]]);
  await expect.element(page.getByRole("button", { name: "Play", exact: true })).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  expect(play).toHaveBeenCalledOnce();
  await userEvent.keyboard("{Escape}");
  await expect.element(picked("Difficulty")).toMatchTextContent("Medium");
  await userEvent.keyboard("{Escape}{Escape}");
  await expect.element(list()).toHaveFocus();
  expect(back).not.toHaveBeenCalled();
});

test("what a song lacks stays the wish for the next one (AC-9)", async () => {
  show({
    songs: [aSong("a", { title: "A", parts: [BASS] }), aSong("b", { title: "B", order: 2, parts: [LEAD, BASS] })],
  });
  await expect.element(list()).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await expect.element(picked("Instrument")).toMatchTextContent("Bass");
  await userEvent.keyboard("{Enter}");
  await expect.element(picked("Difficulty")).toMatchTextContent("Easy");
  await userEvent.keyboard("{Escape}{Escape}");
  await expect.element(list()).toHaveFocus();
  await userEvent.keyboard("{ArrowRight}{Enter}");
  await expect.element(picked("Instrument")).toMatchTextContent("Guitar");
});

test("of several charts, the player chooses one with the mouse, and only those that fit (AC-8, AC-9)", async () => {
  const chart = (id: string, charter: string, parts = [LEAD]) => aSong(id, { title: "Same", charter, parts });
  const { checkSong } = show({
    songs: [chart("1", "First"), chart("2", "Second"), { ...chart("3", "Third"), parts: [BASS] }],
  });
  await page.getByRole("button", { name: "Filters", exact: true }).click();
  await page.getByRole("combobox", { name: "Instrument" }).click();
  await page.getByRole("option", { name: "Guitar", exact: true }).click();
  await page.getByRole("button", { name: "Close the filters" }).click();
  await page.getByRole("option", { name: /Same/ }).click();
  await expect.element(pickList("Chart")).toBeVisible();
  expect(pickList("Chart").getByRole("option").elements()).toHaveLength(2);
  await pickList("Chart")
    .getByRole("option", { name: /Second/ })
    .click();
  await pickList("Instrument")
    .getByRole("option", { name: /Guitar/ })
    .click();
  await page.getByRole("button", { name: "Change the chart: Second" }).click();
  await expect.element(picked("Chart")).toMatchTextContent("Second");
  await picked("Chart").click();
  await picked("Instrument").click();
  await picked("Difficulty").click();
  await expect.element(page.getByText("Ready, 9 notes")).toBeVisible();
  expect(checkSong.mock.calls).toEqual([["2", LEAD]]);
});

test("the wheel moves through the parts, and stays at the ends (AC-9)", async () => {
  const { checkSong } = show({
    songs: [aSong("1", { title: "Both", parts: [LEAD, { ...BASS, difficulty: "expert" }] })],
  });
  await list().getByRole("option", { name: /Both/ }).click();
  await expect.element(picked("Instrument")).toMatchTextContent("Guitar");
  const roll = (deltaY: number) => {
    const event = new WheelEvent("wheel", { deltaY, bubbles: true, cancelable: true });
    pickList("Instrument").element().dispatchEvent(event);
  };
  // The list may begin to listen shortly after it has appeared
  await vi.waitFor(() => {
    roll(100);
    expect(picked("Instrument").element().textContent).toContain("Bass");
  });
  roll(100);
  await expect.element(picked("Instrument")).toMatchTextContent("Bass");
  roll(-100);
  await expect.element(picked("Instrument")).toMatchTextContent("Guitar");
  expect(checkSong).not.toHaveBeenCalled(); // Only a click or Enter goes on
});

/** How well two colors can be told apart, from 1 to 21 (WCAG 2.2). */
const contrast = (...colors: readonly [string, string]) => {
  const [low = 0, high = 0] = colors
    .map((color) => {
      const [red = 0, green = 0, blue = 0] = (color.match(/[\d.]+/g) ?? []).map((part) => {
        const share = Number(part) / 255;
        return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * red + 0.7152 * green + 0.0722 * blue + 0.05;
    })
    .toSorted((a, b) => a - b);
  return high / low;
};

test.each([3, 6])(
  "intensity %i can be seen in the chosen row, and the mouse marks another one (AC-9)",
  async (level) => {
    const song = aSong("1", { title: "Both", parts: [LEAD, BASS], intensities: { lead: level, bass: level } });
    show({ songs: [song] });
    await list().getByRole("option", { name: /Both/ }).click();
    await expect.element(picked("Instrument")).toBeVisible();
    const ring = picked("Instrument").element().querySelector(".intensity .on");
    if (!ring) throw new Error("There is no ring");
    const background = getComputedStyle(picked("Instrument").element()).backgroundColor;
    expect(contrast(getComputedStyle(ring).stroke, background)).toBeGreaterThan(4.5);
    const other = pickList("Instrument").getByRole("option", { selected: false });
    await page.getByRole("heading", { name: "Songs" }).hover(); // After the click, the mouse may lie on a row
    const before = getComputedStyle(other.element()).backgroundColor;
    await other.hover();
    await vi.waitFor(() => expect(getComputedStyle(other.element()).backgroundColor).not.toBe(before));
    await expect.element(picked("Instrument")).toMatchTextContent("Guitar"); // Pointing at it chooses nothing
  },
);

test("a song that cannot be opened says why, and one that is gone leads back to the list (AC-10, AC-11)", async () => {
  const songs = three();
  const { checkSong, openLibrary, draw } = show({ songs });
  checkSong.mockResolvedValue({ problem: { what: "It is closed.", action: "Open it." } });
  await expect.element(list()).toHaveFocus();
  await userEvent.keyboard("{ArrowRight}{Enter}");
  await expect.element(pickList("Instrument")).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await expect.element(pickList("Difficulty")).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await expect.element(page.getByText("It is closed.")).toBeVisible();
  await expect.element(page.getByText("Open it.")).toBeVisible();
  await page.getByRole("button", { name: "Open the library" }).click();
  expect(openLibrary).toHaveBeenCalledOnce();
  draw(songs.filter(({ title }) => title !== "Beta"));
  await expect.element(page.getByRole("alert")).toMatchTextContent("no longer in the list");
  await expect.element(list()).toHaveFocus();
  await expect.element(place()).toMatchTextContent("Song 2 of 2");
});

test("a song from the main menu is shown, also behind a filter and in a closed section (AC-33)", async () => {
  const { showSong } = show({ view: { instrument: "bass" } });
  await expect.element(page.getByText(/No song fits/)).toBeVisible();
  showSong("Beta");
  await expect.element(chosen()).toMatchTextContent("Beta");
  await expect.element(page.getByText(/your search and filters/)).not.toBeInTheDocument();
  await rows().getByText("B", { exact: true }).click(); // Closes its section
  await expect.element(chosen()).not.toMatchTextContent("Beta");
  showSong("Beta");
  await expect.element(chosen()).toMatchTextContent("Beta");
});
