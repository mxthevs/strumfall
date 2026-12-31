import { render } from "preact";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { STANDARD_CHOICE, STANDARD_VIEW } from "../../src/library/setlist-view";
import { Page, type PageProps } from "../../src/ui/page";
import { aSong } from "../library/a-song";

beforeEach(() => history.replaceState(null, ""));
afterEach(() => render(null, document.body));

function show(change: Partial<PageProps["library"]["state"]> = {}) {
  const addDropped = vi.fn();
  const nothing = () => {};
  const actions = {
    ...{ addFiles: nothing, stop: nothing, openRemembered: nothing, readCompletely: nothing, removeFolder: nothing },
    ...{ prefer: nothing, removeSong: nothing, restoreSong: nothing, explain: () => ({ what: "", action: "" }) },
  };
  const props: PageProps = {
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
      ...{ view: STANDARD_VIEW, changeView: nothing, choice: STANDARD_CHOICE, changeChoice: nothing },
      loadPicture: async () => null,
    },
  };
  render(<Page {...props} />, document.body);
  return { addDropped };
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

test("the back button of the browser goes back a screen, and the address says nothing (AC-1)", async () => {
  show();
  const address = location.href;
  await entry("Songs").click();
  await expect.element(title("Songs")).toBeVisible();
  expect(location.href).toBe(address);
  history.back();
  await expect.element(title("Strumfall")).toBeVisible();
  history.forward();
  await expect.element(title("Songs")).toBeVisible();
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
