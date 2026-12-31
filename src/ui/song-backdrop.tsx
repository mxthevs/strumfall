import { useRef } from "preact/hooks";
import { BlurredPicture } from "./blurred-picture";

/** The picture of the chosen song, blurred and dark behind its details (SPEC-008, F-34). `undefined` means that nobody
 * knows it yet, and leaves the last one, so that moving through the list does not flicker. */
export function SongBackdrop({ address }: { address: string | null | undefined }) {
  const last = useRef<{ now: string | null; before: string | null }>({ now: null, before: null });
  if (address !== undefined && address !== last.current.now) {
    last.current = { now: address, before: last.current.now };
  }
  const { now, before } = last.current;
  return (
    <div className="backdrop" aria-hidden="true">
      {before && <BlurredPicture key={before} className="leaving" address={before} />}
      {now && <BlurredPicture key={now} className="" address={now} />}
    </div>
  );
}
