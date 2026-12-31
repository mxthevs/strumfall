import { useState } from "preact/hooks";
import { choosePart, type Entry } from "../library/setlist";
import type { SetlistChoice } from "../library/setlist-view";
import { INSTRUMENTS, type Part, type Song } from "../library/song";
import { InstrumentIcon } from "./instrument-icon";
import { KeyHints } from "./key-hints";
import { useMenuActions } from "./menu-actions";
import { PickList, type PickOption } from "./pick-list";
import { PlayStep, type Preparation } from "./play-step";
import { DIFFICULTY_NAMES, INSTRUMENT_NAMES, lengthWords } from "./song-words";

const HINTS = [
  { keys: "↑ ↓", does: "Move" },
  { keys: "Enter", does: "Choose" },
  { keys: "Esc", does: "Back" },
];
const LAST_HINTS = [
  { keys: "Tab", does: "Move" },
  { keys: "Enter", does: "Play" },
  { keys: "Esc", does: "Back" },
];
const STEP_NAMES = { chart: "Chart", instrument: "Instrument", difficulty: "Difficulty" } as const;
type Step = keyof typeof STEP_NAMES;

type Pick = PickOption & { change: Partial<SetlistChoice> };

const charterName = (charter: string) => charter || "Unknown charter";

const chartsToPick = ({ charts }: Entry): Pick[] => {
  return charts.map(({ id, charter, length }) => {
    return { key: id, name: charterName(charter), detail: lengthWords(length), change: { songId: id } };
  });
};
const instrumentsToPick = ({ parts, intensities }: Song, wanted: SetlistChoice): Pick[] => {
  return INSTRUMENTS.filter((instrument) => parts.some((part) => part.instrument === instrument)).map((instrument) => {
    const part = choosePart(parts, { ...wanted, instrument });
    return {
      key: instrument,
      name: INSTRUMENT_NAMES[instrument],
      detail: part ? `${part.notes} notes on ${DIFFICULTY_NAMES[part.difficulty]}` : "",
      icon: <InstrumentIcon {...{ instrument, intensity: intensities?.[instrument] }} />,
      change: { instrument },
    };
  });
};
const difficultiesToPick = ({ parts }: Song, { instrument }: Part): Pick[] => {
  return parts
    .filter((part) => part.instrument === instrument)
    .map(({ difficulty, notes }) => {
      return {
        key: difficulty,
        name: DIFFICULTY_NAMES[difficulty],
        detail: `${notes} notes`,
        change: { difficulty },
      };
    });
};

export type PartChoiceProps = {
  entry: Entry;
  choice: SetlistChoice;
  changeChoice: (change: Partial<SetlistChoice>) => void;
  preparation: Preparation;
  openLibrary: () => void;
  back: () => void;
};

/** Chart, instrument, and difficulty of the chosen song, one after the other (SPEC-008, F-22). */
export function PartChoice({ entry, choice, changeChoice, preparation, openLibrary, back }: PartChoiceProps) {
  const [at, setAt] = useState(0);
  const { front, charts } = entry;
  const song = charts.find(({ id }) => id === choice.songId) ?? front;
  const part = choosePart(song.parts, choice);
  const steps: readonly Step[] =
    charts.length > 1 ? ["chart", "instrument", "difficulty"] : ["instrument", "difficulty"];
  const step = steps[at];
  useMenuActions((action) => {
    if (action !== "back") return false;
    if (at > 0) setAt(at - 1);
    else back();
    return true;
  });
  if (!part) return null; // Such a song is not in the list

  const picks: Readonly<Record<Step, () => Pick[]>> = {
    chart: () => chartsToPick(entry),
    instrument: () => instrumentsToPick(song, choice),
    difficulty: () => difficultiesToPick(song, part),
  };
  const pickedKeys: Readonly<Record<Step, string>> = { chart: song.id, ...part };
  const options = step ? picks[step]() : [];
  // What the player only leaves as it is stays the wish for the next song, also where this one lacks it (F-23)
  const move = (index: number) => {
    const option = options[index];
    if (step && option && option.key !== pickedKeys[step]) changeChoice(option.change);
  };
  const done: Readonly<Record<Step, string>> = {
    chart: charterName(song.charter),
    instrument: INSTRUMENT_NAMES[part.instrument],
    difficulty: DIFFICULTY_NAMES[part.difficulty],
  };
  const stepName = step ? STEP_NAMES[step] : "Play";
  return (
    <>
      <section className="part-choice" aria-label="What to play">
        <h2 dir="auto">{front.title}</h2>
        <p className="artist" dir="auto">
          {front.artist}
        </p>
        <p className="path">
          {steps.slice(0, at).map((each, index) => {
            return (
              <button key={each} type="button" onClick={() => setAt(index)}>
                <span className="only-heard">Change the {STEP_NAMES[each].toLowerCase()}: </span>
                {done[each]}
              </button>
            );
          })}
          <span>{stepName}</span>
        </p>
        {step ? (
          <PickList
            key={step}
            label={stepName}
            options={options}
            picked={Math.max(
              0,
              options.findIndex(({ key }) => key === pickedKeys[step]),
            )}
            onMove={move}
            onChoose={(index) => {
              move(index);
              setAt(at + 1);
            }}
          />
        ) : (
          <PlayStep songId={song.id} {...{ part, preparation, openLibrary }} />
        )}
      </section>
      <KeyHints status={`${stepName}, step ${at + 1} of ${steps.length + 1}`} hints={step ? HINTS : LAST_HINTS} />
    </>
  );
}
