import type { ComponentChildren, Ref } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { NO_FILTER, type Order, type SetlistView } from "../library/setlist-view";
import type { Part } from "../library/song";
import { Choice } from "./choice";
import { focusFirst, moveFocus } from "./move-focus";
import { DIFFICULTY_NAMES, INSTRUMENT_NAMES } from "./song-words";

const ORDER_NAMES: Readonly<Record<Order, string>> = {
  title: "Title",
  artist: "Artist",
  album: "Album",
  year: "Year",
  length: "Length",
  added: "Date added",
};

export type SwitchProps = { children: ComponentChildren; isOn: boolean; onChange: (isOn: boolean) => void };
export const Switch = ({ children, isOn, onChange }: SwitchProps) => {
  return (
    <label className="switch">
      <input type="checkbox" checked={isOn} onChange={({ currentTarget }) => onChange(currentTarget.checked)} />{" "}
      {children}
    </label>
  );
};

export type SongOptionsProps = {
  view: SetlistView;
  changeView: (change: Partial<SetlistView>) => void;
  genres: readonly string[];
  search: string;
  onSearch: (search: string) => void;
  searchRef: Ref<HTMLInputElement>;
  /** The mouse is done with the order, so the keys can go back to the list. */
  onOrdered?: () => void;
  /** The screen opened the filters, and wants to know when they close. */
  areOpened?: boolean;
  onClosed?: () => void;
  /** More switches below the filters. */
  children?: ComponentChildren;
};

export const hasFilter = ({ instrument, difficulty, genre, isOpen }: SetlistView) => {
  return Boolean(instrument || difficulty || genre !== null || isOpen);
};

const choicesOf = <T extends string>(names: Readonly<Record<T, string>>) => Object.entries(names) as [T, string][];
const ORDER_CHOICES = choicesOf(ORDER_NAMES);
const INSTRUMENT_CHOICES = choicesOf(INSTRUMENT_NAMES);
const DIFFICULTY_CHOICES = choicesOf(DIFFICULTY_NAMES);

/** The bar above a list of songs: search, order, and filters. */
export function SongOptions(props: SongOptionsProps) {
  const {
    view,
    changeView,
    genres,
    search,
    onSearch,
    searchRef,
    onOrdered,
    areOpened = false,
    onClosed,
    children,
  } = props;
  const [isOpen, setIsOpen] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const filters = useRef<HTMLFieldSetElement>(null);
  const isFiltered = hasFilter(view);
  useEffect(() => {
    if (areOpened) setIsOpen(true);
  }, [areOpened]);
  useEffect(() => {
    if (isOpen && areOpened) focusFirst(filters.current);
  }, [isOpen, areOpened]);
  const close = () => {
    setIsOpen(false);
    if (areOpened) onClosed?.();
    else opener.current?.focus(); // Else the focus would be lost with the button
  };
  const onKeyInFilters = (event: KeyboardEvent) => {
    if (!isOpen || event.defaultPrevented) return;
    const { key } = event;
    if (key === "Escape" || key === "Backspace") close();
    else if (key === "ArrowUp" || key === "ArrowDown") moveFocus(filters.current, key === "ArrowDown" ? 1 : -1);
    else return;
    event.preventDefault(); // The screen would go back, or move its list
  };
  return (
    <div className="song-options">
      <input
        ref={searchRef}
        type="search"
        aria-label="Search"
        placeholder="Search"
        value={search}
        onInput={({ currentTarget }) => onSearch(currentTarget.value)}
      />
      <Choice<Order>
        label="Sort by"
        value={view.order}
        names={ORDER_CHOICES}
        onChange={(order) => order && changeView({ order })}
        onPicked={onOrdered}
      />
      <button
        type="button"
        aria-label={view.isDescending ? "Descending" : "Ascending"}
        onClick={({ detail }) => {
          changeView({ isDescending: !view.isDescending });
          if (detail > 0) onOrdered?.(); // Not after a press of a key
        }}
      >
        {view.isDescending ? "↓" : "↑"}
      </button>
      {/* biome-ignore lint/a11y/noStaticElementInteractions: It only listens to the keys of the controls inside */}
      <div className="filters" onKeyDown={onKeyInFilters}>
        <button
          type="button"
          ref={opener}
          aria-expanded={isOpen}
          aria-controls="song-filters"
          onClick={() => (isOpen ? close() : setIsOpen(true))}
        >
          {isFiltered ? "Filters (on)" : "Filters"}
        </button>
        <fieldset
          ref={filters}
          id="song-filters"
          className="frosted"
          hidden={!isOpen}
          aria-label="Show only songs with"
        >
          <div className="filters-head">
            <p>Show only songs with</p>
            <button type="button" className="close" aria-label="Close the filters" onClick={close}>
              <svg viewBox="0 0 16 16" aria-hidden="true">
                <path d="M3 3L13 13M13 3L3 13" />
              </svg>
            </button>
          </div>
          <Choice<Part["instrument"]>
            label="Instrument"
            value={view.instrument}
            names={INSTRUMENT_CHOICES}
            none="Any"
            onChange={(instrument) => changeView({ instrument })}
          />
          <Choice<Part["difficulty"]>
            label="Difficulty"
            value={view.difficulty}
            names={DIFFICULTY_CHOICES}
            none="Any"
            onChange={(difficulty) => changeView({ difficulty })}
          />
          <Choice<string>
            label="Genre"
            value={view.genre}
            names={genres.map((genre) => [genre, genre] as const)}
            none="Any"
            onChange={(genre) => changeView({ genre })}
          />
          <Switch isOn={view.isOpen} onChange={(isOn) => changeView({ isOpen: isOn })}>
            Files that can be opened now
          </Switch>
          {children}
          <button type="button" disabled={!isFiltered} onClick={() => changeView(NO_FILTER)}>
            Remove all filters
          </button>
        </fieldset>
      </div>
    </div>
  );
}
