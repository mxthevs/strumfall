import { render } from "preact";
import { afterEach, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { DeletePanel } from "../../src/ui/delete-panel";

afterEach(() => render(null, document.body));

const press = (name: string) => page.getByRole("button", { name, exact: true }).click();

test("asks once, and does nothing when it is cancelled (AC-17)", async () => {
  const deleteEverything = vi.fn(async () => true);
  render(<DeletePanel deleteEverything={deleteEverything} />, document.body);
  await press("Delete everything");
  await expect.element(page.getByText(/cannot be undone/)).toBeVisible();
  await expect.element(page.getByText(/songs and files are not touched/)).toBeVisible();
  await press("Cancel");
  await expect.element(page.getByText(/cannot be undone/)).not.toBeInTheDocument();
  expect(deleteEverything).not.toHaveBeenCalled();
});

test("says deleted only when it is", async () => {
  const deletion = Promise.withResolvers<boolean>();
  render(<DeletePanel deleteEverything={() => deletion.promise} />, document.body);
  await press("Delete everything");
  await press("Yes, delete everything");
  await expect.element(page.getByText("Deleting...")).toBeVisible();
  await expect.element(page.getByText(/is deleted/)).not.toBeInTheDocument();
  deletion.resolve(true);
  await expect.element(page.getByText(/is deleted/)).toBeVisible();
});

test("does not say deleted when it failed", async () => {
  const deletion = Promise.withResolvers<boolean>();
  render(<DeletePanel deleteEverything={() => deletion.promise} />, document.body);
  await press("Delete everything");
  await press("Yes, delete everything");
  await expect.element(page.getByText("Deleting...")).toBeVisible();
  deletion.resolve(false);
  await expect.element(page.getByText("Deleting...")).not.toBeInTheDocument();
  await expect.element(page.getByText(/is deleted/)).not.toBeInTheDocument();
});
