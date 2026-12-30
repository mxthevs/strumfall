import { render } from "preact";
import { afterEach, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { LibraryState } from "../../src/library/library";
import type { ScanResult } from "../../src/library/scan-folder";
import type { Song } from "../../src/library/song";
import { type LibraryActions, LibraryPanel } from "../../src/ui/library-panel";

afterEach(() => render(null, document.body));

const song = (id: string, more: Partial<Song> = {}): Song => {
  return {
    ...{ id, folderId: "f", path: id, files: [], order: 1, isMissing: false, isRemoved: false, behind: null },
    ...{ title: `Song ${id}`, artist: "Someone", album: "", year: "", genre: "", charter: "" },
    ...{
      length: { ms: 125_000, isEstimate: true },
      settings: {},
      chartHash: id,
      audio: [],
      notices: [],
      problem: null,
    },
    parts: [
      { instrument: "lead", difficulty: "hard", notes: 5 },
      { instrument: "lead", difficulty: "expert", notes: 9 },
      { instrument: "bass", difficulty: "expert", notes: 7 },
    ],
    ...more,
  };
};
const RESULT: ScanResult = {
  ...{ added: 2, changed: 0, moved: 0, returned: 0, missing: 1 },
  ...{ songs: 3, problems: 0, hasUnread: false },
};
const folder = (name: string, access: LibraryState["folders"][number]["access"], isLoose = false) => {
  return { folder: { id: name, name, isLoose, handles: [], isMissing: false }, songs: 3, access, result: null };
};
const EMPTY: LibraryState = {
  ...{ isLoaded: true, folders: [], step: null, outcome: null },
  listing: { listed: [], questions: [], removed: [] },
};

function show(state: Partial<LibraryState> = {}) {
  const actions = {
    ...{ addFiles: vi.fn(), addDropped: vi.fn(), stop: vi.fn(), openRemembered: vi.fn(), readCompletely: vi.fn() },
    ...{ removeFolder: vi.fn(), prefer: vi.fn(), removeSong: vi.fn(), restoreSong: vi.fn() },
    explain: ({ code }: { code: string }) => ({ what: `What of ${code}`, action: `Action of ${code}` }),
  } satisfies LibraryActions;
  const draw = (next: Partial<LibraryState>) => {
    render(<LibraryPanel state={{ ...EMPTY, ...next }} actions={actions} />, document.body);
  };
  draw(state);
  return { ...actions, draw };
}
const button = (name: string) => page.getByRole("button", { name, exact: true });
const region = (name: string | RegExp) => page.getByRole("region", { name });
const all = () => page.elementLocator(document.body);

test("says that it is loading, and never that the library is empty before (AC-10)", async () => {
  const { draw } = show({ isLoaded: false });
  await expect.element(page.getByText("Loading your songs...")).toBeVisible();
  await expect.element(page.getByText(/not added any songs/)).not.toBeInTheDocument();
  draw({});
  await expect.element(page.getByText(/not added any songs/)).toBeVisible();
});

test("takes files from the forms, and the same ones again", async () => {
  const { addFiles } = show();
  const file = new File(["x"], "a.sng");
  const input = page.elementLocator(document.querySelectorAll("input")[1] as HTMLElement);
  await userEvent.upload(input, file);
  await userEvent.upload(input, file);
  expect(addFiles.mock.calls.map(([files]) => files[0].name)).toEqual(["a.sng", "a.sng"]);
  expect(document.querySelector("input")?.webkitdirectory).toBe(true);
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

test("shows the progress, announces only the step, and stops by keyboard (AC-18)", async () => {
  const { stop, draw } = show({ step: { stage: "reading", found: 300, read: 120 } });
  await expect.element(page.getByText("Reading songs...")).toHaveAttribute("aria-live", "polite");
  await expect.element(page.getByText("120 of 300")).not.toHaveAttribute("aria-live");
  await expect.element(page.getByRole("progressbar")).toHaveAttribute("value", "120");
  (button("Stop").element() as HTMLElement).focus();
  await userEvent.keyboard("{Enter}");
  expect(stop).toHaveBeenCalledOnce();
  for (const [outcome, words] of [
    ["stopped", "Stopped. Your library is as before."],
    ["nothing", "There are no songs in what you added. Your library is as before."],
    [RESULT, "Done. 3 songs: 2 new, 1 no longer there."],
    [{ ...RESULT, added: 0, missing: 0, songs: 1 }, "Done. 1 song, nothing new."],
  ] as const) {
    draw({ outcome });
    await expect.element(page.getByText(words)).toHaveAttribute("aria-live", "polite");
  }
});

test("asks whether a folder is the same one (AC-3)", async () => {
  const answer = vi.fn();
  show({ step: { stage: "asking", name: "Songs", answer } });
  await button("It is the same folder").click();
  await button("It is another folder").click();
  expect(answer.mock.calls).toEqual([[true], [false]]);
});

test("shows folders with their state, and asks before it removes one (AC-9)", async () => {
  const { openRemembered, readCompletely, removeFolder, draw } = show({
    folders: [
      { ...folder("A", "open"), result: RESULT },
      folder("B", "asks"),
      folder("C", "closed"),
      folder("D", "missing"),
    ],
  });
  for (const words of ["2 new", "asks for your permission", "Add it again to open", "not where it was"]) {
    await expect.element(region("Folders")).toMatchTextContent(words);
  }
  await button("Open my folders").click();
  await button("Read every song again: A").click();
  await button("Remove: C").click();
  await button("Keep it: C").click();
  expect(removeFolder).not.toHaveBeenCalled();
  await button("Remove: C").click();
  await button("Yes, remove: C").click();
  expect(openRemembered).toHaveBeenCalledOnce();
  expect(readCompletely).toHaveBeenCalledExactlyOnceWith("A");
  expect(removeFolder).toHaveBeenCalledExactlyOnceWith("C");
  draw({ folders: [folder("c.chart", "closed", true)] });
  await expect.element(region("Folders")).toMatchTextContent("Add those files again");
  await expect.element(region("Folders")).not.toMatchTextContent("c.chart");
});

test("a second click in the same place of the line keeps the folder", async () => {
  const { removeFolder } = show({ folders: [folder("A", "closed")] });
  await button("Remove: A").click();
  const first = button("Yes, remove: A").element().parentElement?.querySelector("button");
  first?.click();
  await expect.element(button("Remove: A")).toBeVisible();
  expect(removeFolder).not.toHaveBeenCalled();
});

test("lists songs with their parts, problems with one reason for all, and removed songs", async () => {
  const problem = { part: "library", code: "no-chart" } as const;
  const { removeSong, restoreSong } = show({
    listing: {
      listed: [song("1"), song("2", { isMissing: true }), song("3", { problem }), song("4", { problem })],
      questions: [],
      removed: [song("5")],
    },
  });
  const songs = region("Songs (2 songs)");
  await expect.element(songs).toMatchTextContent("Song 1 Someoneabout 2:05. Guitar (Hard, Expert), Bass (Expert)");
  await expect.element(songs).toMatchTextContent("not where they were");
  const problems = region("Songs that cannot be played (2)");
  await expect.element(problems.getByRole("heading", { name: "What of no-chart" })).toBeVisible();
  await expect.element(problems.getByText("Action of no-chart")).toBeVisible();
  await button("Remove: Song 1, Someone").click();
  // The next press of a key goes on from the neighbor (AC-18)
  await expect.element(button("Remove: Song 2, Someone")).toHaveFocus();
  await button("Bring back: Song 5, Someone").click();
  await expect.element(page.getByRole("heading", { name: /^Removed songs/ })).toHaveFocus();
  expect(removeSong).toHaveBeenCalledExactlyOnceWith("1");
  expect(restoreSong).toHaveBeenCalledExactlyOnceWith("5");
});

test("asks which of two songs with the same chart to list (AC-8)", async () => {
  const songs = [song("1", { path: "Old/One" }), song("2", { title: "Louder", path: "" })];
  const { prefer } = show({ listing: { listed: [], questions: [songs], removed: [] } });
  await expect.element(region("Which one do you want?")).toMatchTextContent("In: Old/One");
  await button("List this one: Louder, Someone").click();
  expect(prefer).toHaveBeenCalledExactlyOnceWith("2");
});

test("markup in a title is shown as text (AC-14)", async () => {
  const title = "<img src=x onerror=alert(1)>";
  show({ listing: { listed: [song("1", { title })], questions: [], removed: [] } });
  await expect.element(all()).toMatchTextContent(title);
  expect(document.querySelector("img")).toBeNull();
});

test("a long list is drawn in steps, up to its last song (F-28)", async () => {
  const listed = Array.from({ length: 1001 }, (_, i) => song(`${i}`));
  show({ listing: { listed, questions: [], removed: [] } });
  const rows = () => document.querySelectorAll(".songs li").length;
  expect(rows()).toBeLessThan(1001);
  await expect.poll(rows).toBe(1001);
});
