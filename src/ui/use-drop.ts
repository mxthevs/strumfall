import { useEffect } from "preact/hooks";

/** Must read the data in the event itself. */
export type AddDropped = (data: DataTransfer) => void;

/** Files can be dropped anywhere on the page. Without this, the browser would open them instead of the game. */
export function useDrop(addDropped: AddDropped) {
  useEffect(() => {
    const holdsFiles = ({ dataTransfer }: DragEvent) => dataTransfer?.types.includes("Files") ?? false;
    const allow = (event: DragEvent) => {
      if (holdsFiles(event)) event.preventDefault();
    };
    const drop = (event: DragEvent) => {
      if (!event.dataTransfer || !holdsFiles(event)) return;
      event.preventDefault();
      addDropped(event.dataTransfer);
    };
    addEventListener("dragover", allow);
    addEventListener("drop", drop);
    return () => {
      removeEventListener("dragover", allow);
      removeEventListener("drop", drop);
    };
  }, [addDropped]);
}
