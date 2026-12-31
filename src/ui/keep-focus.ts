/** Call it before the row of this button goes away. Otherwise, the next press of Tab starts at the top of the page. */
export function focusNeighbor(button: HTMLElement) {
  const row = button.closest("li, tr");
  // In a table, the line of a section may be in between, whose button does something else
  const nextButton = (from: Element | null | undefined, step: "nextElementSibling" | "previousElementSibling") => {
    for (let each = from?.[step]; each; each = each[step]) {
      const found = each.querySelector<HTMLElement>("button:not([aria-expanded])");
      if (found) return found;
    }
    return null;
  };
  const heading = button.closest("section")?.querySelector("h2");
  (nextButton(row, "nextElementSibling") ?? nextButton(row, "previousElementSibling") ?? heading)?.focus();
}
