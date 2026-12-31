const CONTROLS = "button, input, textarea, a[href], summary, [tabindex='0']";
const GROUPS = "section, fieldset, tbody, form";

const isUsable = (control: HTMLElement) => control.checkVisibility() && !control.matches(":disabled");
const controlsIn = (area: Element) => [...area.querySelectorAll<HTMLElement>(CONTROLS)].filter(isUsable);

/** To the next control in this part of the page, and from the last one to the first. */
export function moveFocus(area: Element | null, by: 1 | -1) {
  if (!area) return;
  const all = controlsIn(area);
  const at = all.indexOf(document.activeElement as HTMLElement);
  const from = at < 0 && by < 0 ? 0 : at;
  all[(from + by + all.length) % all.length]?.focus();
}

/** To the first control of the next or previous part, such as the next section of a page. */
export function jumpFocus(area: Element, by: 1 | -1) {
  const all = controlsIn(area);
  const firsts = all.filter((control, i) => control.closest(GROUPS) !== all[i - 1]?.closest(GROUPS));
  const now = document.activeElement;
  const isBeyond = (control: Element) => {
    if (!now || control === now) return false;
    const place = now.compareDocumentPosition(control);
    return Boolean(place & (by > 0 ? Node.DOCUMENT_POSITION_FOLLOWING : Node.DOCUMENT_POSITION_PRECEDING));
  };
  const beyond = firsts.filter(isBeyond);
  (by > 0 ? beyond[0] : beyond.at(-1))?.focus();
}

export const focusFirst = (area: Element | null) => {
  if (area) controlsIn(area)[0]?.focus();
};
