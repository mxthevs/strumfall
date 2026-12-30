/** Call it before the row of this button goes away. Otherwise, the next press of Tab starts at the top of the page. */
export function focusNeighbor(button: HTMLElement) {
  const row = button.closest("li");
  const neighbor = row?.nextElementSibling ?? row?.previousElementSibling;
  const next = neighbor?.querySelector("button") ?? button.closest("section")?.querySelector("h2");
  next?.focus();
}
