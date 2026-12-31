import { render } from "preact";
import { useState } from "preact/hooks";
import { afterEach, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { Choice } from "../../src/ui/choice";
import "../../src/app/style.css";

afterEach(() => render(null, document.body));

const FRUITS = [
  ["apple", "Apple"],
  ["pear", "Pear"],
  ["peach", "Peach"],
  ["plum", "Plum"],
] as const;
type Fruit = (typeof FRUITS)[number][0];

function show() {
  const onChange = vi.fn();
  const onPicked = vi.fn();
  const Example = () => {
    const [value, setValue] = useState<Fruit | null>(null);
    const change = (next: Fruit | null) => {
      onChange(next);
      setValue(next);
    };
    return (
      <>
        <Choice<Fruit> label="Fruit" none="Any" names={FRUITS} onChange={change} {...{ value, onPicked }} />
        <button type="button">Next</button>
      </>
    );
  };
  render(<Example />, document.body);
  return { onChange, onPicked };
}
const control = () => page.getByRole("combobox", { name: "Fruit" });
const list = () => page.getByRole("listbox", { name: "Fruit" });
const option = (name: string) => page.getByRole("option", { name, exact: true });
/** The name that a screen reader says while the list is open. */
const active = () => {
  return document.getElementById(control().element().getAttribute("aria-activedescendant") ?? "")?.textContent;
};

test("the keys open the list, move in it, and choose (AC-29)", async () => {
  const { onChange, onPicked } = show();
  await expect.element(control()).toHaveTextContent("Any");
  await userEvent.keyboard("{Tab}{ArrowDown}");
  await expect.element(list()).toBeVisible();
  await expect.element(option("Any")).toHaveAttribute("aria-selected", "true");
  for (const [key, name] of [
    ["{ArrowDown}", "Apple"],
    ["{End}", "Plum"],
    ["{ArrowDown}", "Plum"],
    ["{ArrowUp}", "Peach"],
    ["{Home}", "Any"],
    ["{ArrowUp}", "Any"],
    ["pea", "Pear"],
    ["c", "Peach"],
  ] as const) {
    await userEvent.keyboard(key);
    await expect.poll(active).toBe(name);
  }
  expect(onChange).not.toHaveBeenCalled(); // Only looking
  await userEvent.keyboard("{Enter}");
  await expect.element(control()).toHaveTextContent("Peach");
  await expect.element(list()).not.toBeInTheDocument();
  await expect.element(control()).toHaveFocus();
  expect(onChange.mock.calls).toEqual([["peach"]]);
  expect(onPicked).not.toHaveBeenCalled();
});

test("escape, and leaving it, close the list, and only Tab takes the choice along (AC-29)", async () => {
  const { onChange } = show();
  await userEvent.keyboard("{Tab}{Enter}{End}");
  await expect.poll(active).toBe("Plum");
  await userEvent.keyboard("{Escape}");
  await expect.element(list()).not.toBeInTheDocument();
  expect(onChange).not.toHaveBeenCalled();
  await control().click();
  await expect.element(list()).toBeVisible();
  await page.getByRole("button", { name: "Next" }).click();
  await expect.element(list()).not.toBeInTheDocument();
  expect(onChange).not.toHaveBeenCalled();
  await control().click();
  await userEvent.keyboard("{End}");
  await expect.poll(active).toBe("Plum");
  await userEvent.keyboard("{Tab}");
  await expect.element(control()).toHaveTextContent("Plum");
  await expect.element(page.getByRole("button", { name: "Next" })).toHaveFocus();
});

test("the mouse chooses, and says so (AC-29)", async () => {
  const { onChange, onPicked } = show();
  await control().click();
  await option("Pear").click();
  await expect.element(control()).toHaveTextContent("Pear");
  await expect.element(control()).toHaveFocus();
  expect(onPicked).toHaveBeenCalledOnce();
  await control().click();
  await option("Any").click();
  await expect.element(control()).toHaveTextContent("Any");
  expect(onChange.mock.calls).toEqual([["pear"], [null]]);
});
