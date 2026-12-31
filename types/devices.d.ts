// WebHID and WebUSB are missing in TypeScript's browser types. Only what the guitar readers use is described here
type DeviceFilter = { vendorId: number; productId: number };
interface DeviceList<Device> extends EventTarget {
  getDevices(): Promise<Device[]>;
}

interface HidDevice extends DeviceFilter {
  readonly opened: boolean;
  open(): Promise<void>;
  oninputreport: ((event: { data: DataView }) => void) | null;
}
interface HidDevices extends DeviceList<HidDevice> {
  requestDevice(options: { filters: DeviceFilter[] }): Promise<HidDevice[]>;
}

type UsbEndpoint = { endpointNumber: number; direction: "in" | "out"; packetSize: number };
type UsbInterface = {
  interfaceNumber: number;
  alternate: {
    interfaceClass: number;
    interfaceSubclass: number;
    interfaceProtocol: number;
    endpoints: UsbEndpoint[];
  };
};
interface UsbDevice extends DeviceFilter {
  readonly opened: boolean;
  readonly configuration: { interfaces: UsbInterface[] } | null;
  open(): Promise<void>;
  selectConfiguration(value: number): Promise<void>;
  claimInterface(interfaceNumber: number): Promise<void>;
  transferIn(endpointNumber: number, length: number): Promise<{ data?: DataView }>;
}
interface UsbDevices extends DeviceList<UsbDevice> {
  requestDevice(options: { filters: DeviceFilter[] }): Promise<UsbDevice>;
}

interface Navigator {
  readonly hid?: HidDevices;
  readonly usb?: UsbDevices;
}
