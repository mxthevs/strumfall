import { createContext } from "preact";
import type { DeviceKind } from "../settings/controls";

/** What the player used last. The hints name its controls (SPEC-010, F-14). */
export const UsedDevice = createContext<DeviceKind>("keyboard");
