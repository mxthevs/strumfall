import type { ComponentChildren, Ref } from "preact";
import { useRef, useState } from "preact/hooks";
import { NO_FILTER, type Order, type SetlistView } from "../library/setlist-view";
import type { Part } from "../library/song";
import { DIFFICULTY_NAMES, INSTRUMENT_NAMES } from "./song-words";

const ORDER_NAMES: Readonly<Record<Order, string>> = {
  title: "Title",
  artist: "Artist",
  album: "Album",
  year: "Year",
  length: "Length",
  added: "Date added",
};

type ChoiceProps<T extends string> = {
  label: string;
  value: T | null;
  names: readonly (readonly [T, string])[];
  onChange: (value: T | null) => void;
  /** Stands for no choice. Without it, there always is one. */
  none?: string;
  /** After a choice with the mouse. With the keyboard, the player may still be looking through the names. */
  onPicked?: (() => void) | undefined;
};

function Choice<T extends string>({ label, value, names, onChange, none, onPicked }: ChoiceProps<T>) {
  const isByMouse = useRef(false);
  return (
    <label>
      <span>{label}</span>{" "}
      <select
        value={value ?? ""}
        onPointerDown={() => {
          isByMouse.current = true;
        }}
        onKeyDown={() => {
          isByMouse.current = false;
        }}
        onChange={({ currentTarget }) => {
          onChange((currentTarget.value || null) as T | null);
          if (isByMouse.current) onPicked?.();
        }}
      >
        {none && <option value="">{none}</option>}
        {names.map(([each, name]) => {
          return (
            <option key={each} value={each}>
              {name}
            </option>
          );
        })}
      </select>
    </label>
  );
}

export type SwitchProps = { children: ComponentChildren; isOn: boolean; onChange: (isOn: boolean) => void };
export const Switch = ({ children, isOn, onChange }: SwitchProps) => {
  return (
    <label>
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
  const { view, changeView, genres, search, onSearch, searchRef, onOrdered, children } = props;
  const [isOpen, setIsOpen] = useState(false);
  const isFiltered = hasFilter(view);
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
      <button type="button" aria-expanded={isOpen} aria-controls="song-filters" onClick={() => setIsOpen(!isOpen)}>
        {isFiltered ? "Filters (on)" : "Filters"}
      </button>
      <fieldset id="song-filters" hidden={!isOpen} aria-label="Show only songs with">
        <p>Show only songs with</p>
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
  );
}
