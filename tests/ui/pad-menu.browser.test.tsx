import { render } from "preact";
import { afterEach, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { KeyHints } from "../../src/ui/key-hints";
import { useMenuActions } from "../../src/ui/menu-actions";
import { actOnMenu } from "../../src/ui/pad-menu";
import { Switch } from "../../src/ui/song-options";
import { UsedDevice } from "../../src/ui/used-device";

afterEach(() => {
  render(null, document.body);
  vi.restoreAllMocks();
});
const button = (name: string) => page.getByRole("button", { name, exact: true });

test("a screen gets its actions, and answers for them first (AC-7)", async () => {
  const seen: string[] = [];
  const Screen = () => {
    useMenuActions((action) => {
      seen.push(action);
      return action !== "show-song";
    });
    return null;
  };
  render(<Screen />, document.body);
  await vi.waitFor(() => {
    seen.length = 0;
    for (const action of ["up", "right", "choose", "back", "yellow", "blue", "pause"] as const) actOnMenu(action);
    expect(seen).toEqual(["up", "right", "choose", "back", "next-song", "show-song", "filters", "pause"]);
  });
  // Preact takes the listener away a moment after the screen, and the next test must not meet it
  render(null, document.body);
  await vi.waitFor(() => {
    seen.length = 0;
    actOnMenu("pause");
    expect(seen).toEqual([]);
  });
});

test("without such a screen, it goes through the controls and uses them (AC-7)", async () => {
  const press = vi.fn();
  const change = vi.fn();
  render(
    <>
      <section>
        <button type="button" onClick={press}>
          One
        </button>
        <button type="button" disabled>
          Nothing
        </button>
        <input type="range" aria-label="Volume" min={0} max={100} value={50} onInput={change} />
      </section>
      <section>
        <Switch isOn={false} onChange={change}>
          Two
        </Switch>
      </section>
    </>,
    document.body,
  );
  actOnMenu("down");
  await expect.element(button("One")).toHaveFocus();
  actOnMenu("choose");
  expect(press).toHaveBeenCalledOnce();
  actOnMenu("down");
  const volume = page.getByRole("slider", { name: "Volume" });
  await expect.element(volume).toHaveFocus();
  actOnMenu("right");
  await expect.element(volume).toHaveValue("55");
  expect(change).toHaveBeenCalledOnce();
  actOnMenu("up");
  actOnMenu("right");
  await expect.element(page.getByRole("checkbox", { name: "Two" })).toHaveFocus();
  actOnMenu("choose");
  expect(change).toHaveBeenLastCalledWith(true);
  actOnMenu("left");
  await expect.element(button("One")).toHaveFocus();
});

test("says no to what the browser allows only for a real key or click (AC-8)", async () => {
  const press = vi.fn();
  render(
    <button type="button" data-needs-key onClick={press}>
      Add a folder
    </button>,
    document.body,
  );
  const isActive = vi.spyOn(navigator.userActivation, "isActive", "get").mockReturnValue(false);
  actOnMenu("down");
  expect(actOnMenu("choose")).toBe(false);
  expect(press).not.toHaveBeenCalled();
  isActive.mockReturnValue(true);
  expect(actOnMenu("choose")).toBe(true);
  expect(press).toHaveBeenCalledOnce();
});

test("the hints name the controls of the device, with words and not only colors (AC-10)", async () => {
  const hints = [
    { keys: "Enter", does: "Choose" },
    { keys: "/", does: "Search" },
    { keys: "← →", does: "Jump" },
  ];
  const draw = (device: "keyboard" | "guitar") => {
    render(
      <UsedDevice.Provider value={device}>
        <KeyHints status="" hints={hints} />
      </UsedDevice.Provider>,
      document.body,
    );
  };
  draw("keyboard");
  await expect.element(page.getByRole("list", { name: "Keys" })).toHaveTextContent("Enter Choose/ Search← → Jump");
  draw("guitar");
  await expect.element(page.getByRole("list", { name: "Keys" })).toHaveTextContent("Green ChooseOrange + strum Jump");
});
