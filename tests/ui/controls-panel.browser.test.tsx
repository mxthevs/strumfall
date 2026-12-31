import { render } from "preact";
import { afterEach, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { assign, assignmentOf, STANDARD_CONTROLS } from "../../src/settings/controls";
import { ControlsPanel, type ControlsView } from "../../src/ui/controls-panel";
import { aControlsView } from "./a-controls-view";

afterEach(() => render(null, document.body));

function show(change: Partial<ControlsView> = {}) {
  const stop = vi.fn();
  const actions = { setPadKind: vi.fn(), assign: vi.fn(), reset: vi.fn(), watch: vi.fn(() => stop) };
  render(<ControlsPanel view={aControlsView(change)} actions={actions} />, document.body);
  return { actions, stop };
}
const button = (name: string) => page.getByRole("button", { name, exact: true });

test("shows what each control is, and what is pressed now (F-8)", async () => {
  const { actions, stop } = show({ isDown: (control, source) => control === "red" && source === "pad" });
  await expect.element(button("Green on the keyboard: A")).toBeVisible();
  await expect.element(button("Strum up on the keyboard: ↑")).toBeVisible();
  await expect.element(button("Red on the guitar: Button 2")).toHaveClass("down");
  await expect.element(button("Red on the keyboard: S")).not.toHaveClass("down");
  await vi.waitFor(() => expect(actions.watch).toHaveBeenCalledOnce());
  render(null, document.body);
  await vi.waitFor(() => expect(stop).toHaveBeenCalledOnce()); // Preact ends effects a moment later
});

test("keys have the names of the player's keyboard, and Escape is fixed (AC-4)", async () => {
  const keyboard = assign(assignmentOf(STANDARD_CONTROLS, "keyboard", false), "green", "KeyQ");
  show({ keyNames: { KeyQ: "a" }, assignments: { ...aControlsView().assignments, keyboard } });
  await expect.element(button("Green on the keyboard: A")).toBeVisible();
  expect(page.getByRole("button", { name: /^Pause on the keyboard/ }).query()).toBeNull();
  await expect.element(page.getByText("Esc", { exact: true })).toBeVisible();
});

test("asks for the press, and says what the device does not have", async () => {
  const { actions } = show({
    padKind: "controller",
    assigning: { device: "controller", control: "blue" },
    isMissing: (input) => input === "button 9",
  });
  await expect.element(button("Blue on the controller: Press it now...")).toBeVisible();
  await expect.element(page.getByText("Press blue on the controller. Escape cancels.")).toBeVisible();
  await expect.element(page.getByRole("row", { name: /^Pause/ })).toMatchTextContent("Not on this device");
  await button("Orange on the controller: Button 5").click();
  expect(actions.assign).toHaveBeenCalledWith("controller", "orange");
  await button("Reset the controller").click();
  expect(actions.reset).toHaveBeenCalledWith("controller");
});

test("invites the player to open an issue for a device that does not work (F-5)", async () => {
  show();
  const link = page.getByRole("link", { name: "open an issue" });
  await expect.element(link).toHaveAttribute("href", "https://github.com/mxthevs/strumfall/issues");
  await expect.element(link).toHaveAttribute("rel", "noreferrer");
});
