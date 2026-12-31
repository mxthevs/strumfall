import { render } from "preact";
import { afterEach, expect, test, vi } from "vitest";
import { cdp, page, userEvent } from "vitest/browser";
import "../../src/app/style.css";
import { type PlaySettings, STANDARD_PLAY_SETTINGS } from "../../src/settings/play-settings";
import { type PlayedSong, SongScreen, type SongStage } from "../../src/ui/song-screen";
import { aSong } from "../library/a-song";

afterEach(() => {
  render(null, document.body);
  vi.useRealTimers();
});

const RESULT = { notes: 430, hits: 412, longestCombo: 99, wrongStrums: 3, averageMs: -20.4, timing: 5 };
const part = { instrument: "lead", difficulty: "expert", notes: 430 } as const;

function show(stage: SongStage, more: Partial<PlayedSong> = {}) {
  const actions = { goOn: vi.fn(), beginAgain: vi.fn(), pause: vi.fn(), leave: vi.fn() };
  const canvas = document.createElement("canvas");
  let settings = { ...STANDARD_PLAY_SETTINGS, timing: 5 };
  const changeSettings = vi.fn((change: Partial<PlaySettings>) => {
    settings = { ...settings, ...change };
    draw(stage);
  });
  const draw = (now: SongStage) => {
    const song = aSong("1", { title: "Synthetic", artist: "Nobody" });
    const playing = { song, part, stage: now, combo: 0, canvas, silentFiles: 0, ...more };
    render(<SongScreen {...{ playing, actions, settings, changeSettings }} />, document.body);
  };
  draw(stage);
  return { actions, changeSettings, draw, canvas };
}
const button = (name: string) => page.getByRole("button", { name, exact: true });

test("while it prepares, it names song and part, and Escape leaves (F-3)", async () => {
  const { actions } = show({ kind: "preparing" });
  await expect.element(page.getByRole("heading", { name: "Synthetic" })).toBeVisible();
  await expect.element(page.getByText("Nobody")).toBeVisible();
  await expect.element(page.getByText("Guitar, Expert")).toBeVisible();
  await expect.element(button("Leave the song")).toHaveFocus();
  await userEvent.keyboard("{Escape}");
  expect(actions.leave).toHaveBeenCalledOnce();
});

test("Enter that is still held from the choice before does not leave the song", async () => {
  const { actions } = show({ kind: "preparing" });
  await expect.element(button("Leave the song")).toHaveFocus();
  const enter = { type: "keyDown", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13, text: "\r" } as const;
  await cdp().send("Input.dispatchKeyEvent", { ...enter, autoRepeat: true });
  expect(actions.leave).not.toHaveBeenCalled();
  await cdp().send("Input.dispatchKeyEvent", { ...enter, type: "keyUp" });
  await cdp().send("Input.dispatchKeyEvent", enter);
  expect(actions.leave).toHaveBeenCalledOnce();
  await cdp().send("Input.dispatchKeyEvent", { ...enter, type: "keyUp" });
});

test("beside the notes there is only the combo, and at the beginning the title (F-15)", async () => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  const { draw, canvas } = show({ kind: "playing" }, { combo: 12, silentFiles: 1 });
  await vi.waitFor(() => expect(canvas.isConnected).toBe(true));
  expect(document.body.textContent).toContain("12 Combo");
  expect(document.body.textContent).toContain("Synthetic");
  expect(document.body.textContent).toContain("1 audio file cannot be played and will be silent."); // AC-2
  vi.advanceTimersByTime(6000);
  draw({ kind: "playing" });
  await vi.waitFor(() => expect(document.body.textContent).not.toContain("Synthetic"));
  expect(document.body.textContent).toContain("12 Combo");
});

test("a pause works with keys and mouse, and names its cause (F-16, F-19)", async () => {
  const why = { what: "The guitar was disconnected.", action: "Connect it." };
  const { actions, changeSettings } = show({ kind: "paused", why });
  await expect.element(page.getByRole("alert")).toMatchTextContent("The guitar was disconnected.");
  await expect.element(button("Continue")).toHaveFocus();
  await userEvent.keyboard("{Escape}");
  expect(actions.leave).not.toHaveBeenCalled(); // A press too many must not end the song
  await userEvent.keyboard("{Enter}");
  expect(actions.goOn).toHaveBeenCalledOnce();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(button("Start again")).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  expect(actions.beginAgain).toHaveBeenCalledOnce();
  await userEvent.keyboard("{ArrowUp}{ArrowUp}");
  await expect.element(page.getByRole("checkbox", { name: /^Lefty Flip/ })).toHaveFocus(); // Around the end
  await button("Leave the song").click();
  expect(actions.leave).toHaveBeenCalledOnce();

  const timing = page.getByRole("spinbutton", { name: "Timing" });
  await timing.fill("-35");
  expect(changeSettings).toHaveBeenLastCalledWith({ timing: -35 });
  await timing.fill("900");
  expect(changeSettings).toHaveBeenLastCalledWith({ timing: -35 });
  await button("Continue").click();
  await expect.element(timing).toHaveValue(-35); // What cannot be used does not stay
  await page.getByRole("checkbox", { name: /Optional Strumming/ }).click();
  expect(changeSettings).toHaveBeenLastCalledWith({ hasOptionalStrumming: false });
  await page.getByRole("slider", { name: "Volume" }).fill("40");
  expect(changeSettings).toHaveBeenLastCalledWith({ volume: 40 });
});

test("a song that does not start says why, and what to do (AC-2, AC-3)", async () => {
  const { actions } = show({ kind: "failed", problem: { what: "No sound.", action: "Connect speakers." } });
  await expect.element(page.getByRole("alert")).toMatchTextContent("No sound.Connect speakers.");
  await expect.element(button("Try again")).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  expect(actions.goOn).toHaveBeenCalledOnce();
  await userEvent.keyboard("{Escape}");
  expect(actions.leave).toHaveBeenCalledOnce();
});

test("the result shows what was judged, and sets the timing that it suggests (F-18)", async () => {
  const { changeSettings } = show({ kind: "over", result: RESULT });
  const result = page.getByRole("region", { name: "Result" });
  for (const text of ["412 of 430 notes hit", "Longest combo99", "Wrong strums3", "20 ms early on average"]) {
    await expect.element(result).toMatchTextContent(text);
  }
  await expect.element(button("Play again")).toHaveFocus(); // Not on "Set it", which only some results have
  await button("Set it").click();
  expect(changeSettings).toHaveBeenLastCalledWith({ timing: -15 });
  await expect.element(result).toMatchTextContent("should be -15 ms. It is now.");
});

test("without a hit there is no average, and a small one suggests nothing", async () => {
  const { draw } = show({ kind: "over", result: { ...RESULT, hits: 0, averageMs: null } });
  await expect.element(page.getByText("Presses")).not.toBeInTheDocument();
  draw({ kind: "over", result: { ...RESULT, averageMs: 4 } });
  await expect.element(page.getByText("4 ms late on average")).toBeVisible();
  await expect.element(button("Set it")).not.toBeInTheDocument();
});
