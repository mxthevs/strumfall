import { render } from "preact";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { type SetlistChoice, STANDARD_CHOICE, STANDARD_VIEW } from "../../src/library/setlist-view";
import { STANDARD_PLAY_SETTINGS } from "../../src/settings/play-settings";
import { Page, type PageProps } from "../../src/ui/page";
import { aSong } from "../library/a-song";
import { aControlsView } from "./a-controls-view";

const TEST_PAGE = location.href;
beforeEach(() => history.replaceState(null, "", "/"));
afterEach(() => {
  render(null, document.body);
  history.replaceState(null, "", TEST_PAGE);
});

function show(
  change: Partial<PageProps["library"]["state"]> = {},
  choice: Partial<SetlistChoice> = {},
  playing: PageProps["music"]["state"] = null,
) {
  const music = { enter: vi.fn(), leave: vi.fn(), toggle: vi.fn(), next: vi.fn(), state: playing };
  const changeChoice = vi.fn();
  const addDropped = vi.fn();
  const nothing = () => {};
  const actions = {
    ...{
      addFiles: nothing,
      stop: nothing,
      openRemembered: nothing,
      readCompletely: nothing,
      rescan: nothing,
      removeFolder: nothing,
    },
    ...{ prefer: nothing, removeSong: nothing, restoreSong: nothing, explain: () => ({ what: "", action: "" }) },
  };
  const songActions = { goOn: vi.fn(), beginAgain: vi.fn(), pause: vi.fn(), leave: vi.fn() };
  const controlsActions = { setPadKind: nothing, assign: nothing, reset: nothing, watch: () => nothing };
  const calibrationActions = {
    ...{ open: nothing, goOnWithPicture: nothing, begin: nothing, stopSong: nothing, accept: nothing, leave: nothing },
  };
  const props: PageProps = {
    music,
    song: { state: null, actions: songActions },
    controls: { view: aControlsView(), actions: controlsActions },
    calibration: { state: null, actions: calibrationActions },
    ...{ usedDevice: "keyboard", needsKey: null },
    ...{ messages: [], onClose: nothing, onReload: nothing, addDropped },
    log: { makeText: () => "", copy: async () => true, save: nothing } as unknown as PageProps["log"],
    deletion: { deleteEverything: async () => true },
    library: {
      state: {
        ...{ isLoaded: true, folders: [], step: null, outcome: null },
        listing: { listed: [aSong("1")], questions: [], removed: [] },
        ...change,
      },
      actions,
    },
    setlist: {
      ...{ view: STANDARD_VIEW, changeView: nothing, choice: { ...STANDARD_CHOICE, ...choice }, changeChoice },
      pictures: { known: () => null, load: async () => {}, refuse: nothing },
      previews: { play: nothing, stop: nothing },
      preparation: {
        checkSong: async () => ({ files: 1, unknownFiles: 0, notices: [], play: nothing }),
        controls: aControlsView(),
        settings: STANDARD_PLAY_SETTINGS,
        changeSettings: nothing,
      },
    },
  };
  render(<Page {...props} />, document.body);
  return { addDropped, music, changeChoice, songActions };
}
const title = (name: string) => page.getByRole("heading", { level: 1, name });
const entry = (name: string) => page.getByRole("navigation").getByRole("button", { name });

test("the main menu works with the keyboard alone, and goes round (AC-1)", async () => {
  show();
  await expect.element(entry("Songs")).toHaveFocus();
  await userEvent.keyboard("{ArrowUp}");
  await expect.element(entry("About")).toHaveFocus();
  await userEvent.keyboard("{ArrowDown}{ArrowDown}");
  await expect.element(entry("Library")).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await expect.element(title("Library")).toHaveFocus();
  await userEvent.keyboard("{Escape}");
  await expect.element(title("Strumfall")).toBeVisible();
});

test("each screen has its address, and the back button of the browser goes back one (AC-1)", async () => {
  show();
  await entry("Songs").click();
  await expect.element(title("Songs")).toBeVisible();
  expect(location.pathname).toBe("/songs");
  history.back();
  await expect.element(title("Strumfall")).toBeVisible();
  expect(location.pathname).toBe("/");
  history.forward();
  await expect.element(title("Songs")).toBeVisible();
});

test("the back button of the browser leaves the choice of the part, and a reload keeps it (SPEC-009, F-8)", async () => {
  const songs = [aSong("1", { parts: [{ instrument: "bass", difficulty: "easy", notes: 5 }] })];
  show({ listing: { listed: songs, questions: [], removed: [] } }, { songId: "1" });
  await entry("Songs").click();
  await expect.element(page.getByRole("listbox", { name: "Songs" })).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await expect.element(page.getByRole("listbox", { name: "Instrument" })).toBeVisible();
  expect(location.pathname).toBe("/songs");
  render(null, document.body);
  show({ listing: { listed: songs, questions: [], removed: [] } }, { songId: "1" });
  await expect.element(page.getByRole("listbox", { name: "Instrument" })).toBeVisible();
  history.back();
  await expect.element(page.getByRole("listbox", { name: "Songs" })).toHaveFocus();
});

test.each([
  ["/library", "Library"],
  ["/songs", "Songs"],
  ["/about", "About"],
])("%s opens that screen, and back leads to the main menu (AC-23)", async (address, name) => {
  history.replaceState(null, "", address);
  show();
  await expect.element(title(name)).toBeVisible();
  await page.getByRole("button", { name: "Back" }).click();
  await expect.element(title("Strumfall")).toBeVisible();
  expect(location.pathname).toBe("/");
});

test("the player in the main menu works with keys and the mouse, and leads to the song (AC-32, AC-33)", async () => {
  const { music, changeChoice } = show({}, {}, { song: aSong("1", { title: "Now" }), isPlaying: true });
  await expect.element(entry("Songs")).toHaveFocus();
  expect(music.enter).toHaveBeenCalledOnce();
  await userEvent.keyboard("p");
  await userEvent.keyboard("N");
  expect(music.toggle).toHaveBeenCalledOnce();
  expect(music.next).toHaveBeenCalledOnce();
  const player = page.getByRole("region", { name: "Music" });
  await player.getByRole("button", { name: "Pause" }).click();
  await player.getByRole("button", { name: "Another song" }).click();
  expect(music.toggle).toHaveBeenCalledTimes(2);
  expect(music.next).toHaveBeenCalledTimes(2);
  await player.getByRole("button", { name: /Show in the song list: Now/ }).click();
  await expect.element(title("Songs")).toBeVisible();
  expect(changeChoice).toHaveBeenCalledWith({ songId: "1" });
  await vi.waitFor(() => expect(music.leave).toHaveBeenCalledOnce());
});

test("without a song to play, there is no player, and its keys do nothing (AC-32)", async () => {
  const { music } = show();
  await expect.element(entry("Songs")).toHaveFocus();
  await expect.element(page.getByRole("status")).toHaveTextContent("1 song");
  expect(page.getByRole("region", { name: "Music" }).elements()).toHaveLength(0);
  await userEvent.keyboard("pns");
  expect(music.toggle).not.toHaveBeenCalled();
  expect(music.next).not.toHaveBeenCalled();
  expect(location.pathname).toBe("/");
});

test("an unknown address opens the main menu (AC-23)", async () => {
  history.replaceState(null, "", "/nothing-here");
  show();
  await expect.element(title("Strumfall")).toBeVisible();
  await expect.poll(() => location.pathname).toBe("/");
});

test("back on the main menu stays there", async () => {
  show();
  await expect.element(entry("Songs")).toHaveFocus();
  await userEvent.keyboard("{Escape}{Backspace}");
  await expect.element(entry("Songs")).toHaveFocus();
});

test("every screen but the library says what the library is doing (AC-2)", async () => {
  show({ step: { stage: "reading", found: 4, read: 1 } });
  await expect.element(page.getByText("Reading songs...")).toHaveAttribute("aria-live", "polite");
  await entry("Songs").click();
  await expect.element(title("Songs")).toBeVisible();
  await expect.element(page.getByRole("progressbar")).toHaveAttribute("value", "1");
  await userEvent.keyboard("{Escape}");
  await entry("Library").click();
  await expect.element(title("Library")).toBeVisible();
  expect(page.getByRole("progressbar").elements()).toHaveLength(1); // Only the one of the library itself
});

test("takes a drop of files anywhere, and leaves other drops to the browser", async () => {
  const { addDropped } = show();
  const drop = (data: DataTransfer) => {
    const event = new DragEvent("drop", { dataTransfer: data, bubbles: true, cancelable: true });
    document.body.dispatchEvent(event);
    return event.defaultPrevented;
  };
  const text = new DataTransfer();
  text.setData("text/plain", "words");
  expect(drop(text)).toBe(false);
  expect(addDropped).not.toHaveBeenCalled();
  const files = new DataTransfer();
  files.items.add(new File(["x"], "a.sng"));
  // Preact begins and ends listening shortly after it has drawn, so the page of an earlier test may still answer
  await expect.poll(() => drop(files) && addDropped.mock.calls.length).toBe(1);
  expect(addDropped.mock.calls[0]?.[0].files[0]?.name).toBe("a.sng");
});
