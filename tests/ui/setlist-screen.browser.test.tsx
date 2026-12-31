import { render } from "preact";
import { useState } from "preact/hooks";
import { afterEach, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { LibraryState } from "../../src/library/library";
import { STANDARD_CHOICE, STANDARD_VIEW } from "../../src/library/setlist-view";
import type { Song } from "../../src/library/song";
import { SetlistScreen } from "../../src/ui/setlist-screen";
import { aSong } from "../library/a-song";
import "../../src/app/style.css";

afterEach(() => render(null, document.body));

const LEAD = { instrument: "lead", difficulty: "expert", notes: 9 } as const;
const BASS = { instrument: "bass", difficulty: "easy", notes: 5 } as const;
const three = () => ["Alpha", "Beta", "Gamma"].map((title, order) => aSong(title, { title, order, parts: [LEAD] }));

type Shown = {
  songs?: readonly Song[];
  access?: LibraryState["folders"][number]["access"];
  picture?: Blob | null;
  isLoaded?: boolean;
};

function show({ songs = three(), access = "open", picture = null, isLoaded = true }: Shown = {}) {
  const loadPicture = vi.fn(async (_: string) => picture);
  const back = vi.fn();
  const openLibrary = vi.fn();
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
  const Screen = ({ listed }: { listed: readonly Song[] }) => {
    const [view, setView] = useState(STANDARD_VIEW);
    const [choice, setChoice] = useState(STANDARD_CHOICE);
    const library = { isLoaded, folders, listing: { listed: [...listed], questions: [], removed: [] } };
    return (
      <SetlistScreen
        {...{ library, view, choice, loadPicture, back, openLibrary }}
        changeView={(change) => setView((before) => ({ ...before, ...change }))}
        changeChoice={(change) => setChoice((before) => ({ ...before, ...change }))}
      />
    );
  };
  const draw = (listed: readonly Song[]) => render(<Screen listed={listed} />, document.body);
  draw(songs);
  return { loadPicture, back, openLibrary, draw };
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
    ["{ArrowDown}", 2],
    ["{End}", 3],
    ["{ArrowDown}", 3],
    ["{Home}", 1],
    ["{ArrowUp}", 1],
    ["{ArrowRight}", 2],
    ["{PageDown}", 3],
    ["{PageUp}", 1],
  ] as const) {
    await userEvent.keyboard(key);
    await expect.element(place()).toMatchTextContent(`Song ${at} of 3`);
  }
  await expect.element(chosen()).toMatchTextContent("Alpha");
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
  await expect.element(place()).toMatchTextContent("Song 3 of 3");
});

test("a long list has only the rows near the chosen one (N-1)", async () => {
  show({ songs: Array.from({ length: 5000 }, (_, i) => aSong(`${i}`, { title: `Song ${i}`, order: i })) });
  await expect.element(list()).toHaveFocus();
  await userEvent.keyboard("{End}");
  await expect.element(chosen()).toMatchTextContent("Song 4999");
  await expect.element(chosen()).toHaveAttribute("aria-posinset", "5000");
  expect(rows().elements().length).toBeLessThan(20);
});

test("shows what a song says, and leaves out what it does not (AC-3)", async () => {
  const full = { artist: "Band", album: "Record", year: "1999", genre: "Rock", charter: "Someone" };
  show({ songs: [aSong("1", { ...full, parts: [LEAD, BASS], intensities: { lead: 0, bass: 5 } })] });
  await expect.poll(() => details().element().textContent).toMatch(/Band.*Record, 1999.*Rock.*Chart by.*Someone.*2:05/);
  await expect.element(page.getByRole("img", { name: "Guitar", exact: true })).toBeVisible();
  await expect.element(page.getByRole("img", { name: "Bass", exact: true })).toBeVisible();
  await expect.element(page.getByRole("img", { name: "Intensity 0 of 6" })).toBeInTheDocument();
  await expect.element(page.getByRole("img", { name: "Intensity 5 of 6" })).toBeInTheDocument();
  await expect.element(details()).toMatchTextContent("Not played yet");
  show({ songs: [aSong("2", { length: null, parts: [LEAD] })] });
  await expect.element(details()).toMatchTextContent("Song 2");
  expect(details().element().textContent).not.toMatch(/Album|Genre|Chart|Length|null|undefined/);
  expect(page.getByRole("img", { name: /Intensity/ }).elements()).toEqual([]);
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
  await expect.element(rows().first()).toMatchTextContent("Gamma");
  await page.getByRole("button", { name: "Filters" }).click();
  await userEvent.selectOptions(page.getByRole("combobox", { name: "Instrument" }), "Bass");
  await expect.element(place()).toMatchTextContent("Song 1 of 1");
  await expect.element(page.getByRole("button", { name: "Filters (on)" })).toBeVisible();
  await page.getByRole("button", { name: "Show all songs" }).click();
  await expect.element(place()).toMatchTextContent("of 3");
});

test("the chosen song stays while others come and go, and else the nearest is chosen (AC-11)", async () => {
  const songs = three();
  const { draw } = show({ songs });
  await expect.element(list()).toHaveFocus();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(chosen()).toMatchTextContent("Beta");
  const more = [aSong("0", { title: "Aaa", order: 9 }), ...songs];
  draw(more);
  await expect.element(place()).toMatchTextContent("Song 3 of 4");
  await expect.element(chosen()).toMatchTextContent("Beta");
  draw(more.filter(({ title }) => title !== "Beta"));
  await expect.element(chosen()).toMatchTextContent("Gamma");
});

test("songs whose folder is not open say why (AC-10)", async () => {
  const { loadPicture } = show({ access: "closed" });
  await expect.element(chosen()).toMatchTextContent("Not open");
  await expect.element(details()).toMatchTextContent("Add it again to open its songs");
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

test("loads the picture only of the song on which the list rests, and lets it go (AC-19)", async () => {
  const picture = await new Promise<Blob | null>((done) => {
    const canvas = Object.assign(document.createElement("canvas"), { width: 4, height: 4 });
    canvas.toBlob(done);
  });
  const revoke = vi.spyOn(URL, "revokeObjectURL");
  const { loadPicture } = show({ picture });
  await expect.element(list()).toHaveFocus();
  loadPicture.mockClear();
  await userEvent.keyboard("{ArrowDown}{ArrowDown}");
  await vi.waitFor(() => expect(document.querySelector("img.cover")).not.toBeNull());
  expect(loadPicture).toHaveBeenLastCalledWith("Gamma");
  render(null, document.body);
  await vi.waitFor(() => expect(revoke).toHaveBeenCalled());
  revoke.mockRestore();
});

test("a picture that cannot be shown leaves the drawn cover (AC-19)", async () => {
  const { loadPicture } = show({ picture: new Blob(["not a picture"]) });
  await vi.waitFor(() => expect(loadPicture).toHaveBeenCalled());
  await vi.waitFor(() => expect(document.querySelector("img.cover")).toBeNull());
  expect(document.querySelector(".cover.drawn")).not.toBeNull();
});
