/**
 * Photorium Direct Camera Tethering Engine (P1)
 * Picture Transfer Protocol (PTP v1.1 / ISO 15740) implementation over WebUSB.
 * Enables live camera connectivity, remote shutter trigger, and instant RAW streaming.
 */

export enum PtpContainerType {
  Undefined = 0,
  Command = 1,
  Data = 2,
  Response = 3,
  Event = 4,
}

export enum PtpOpCode {
  Undefined = 0x1000,
  GetDeviceInfo = 0x1001,
  OpenSession = 0x1002,
  CloseSession = 0x1003,
  GetStorageIDs = 0x1004,
  GetStorageInfo = 0x1005,
  GetNumObjects = 0x1006,
  GetObjectHandles = 0x1007,
  GetObjectInfo = 0x1008,
  GetObject = 0x1009,
  GetThumb = 0x100A,
  DeleteObject = 0x100B,
  SendObjectInfo = 0x100C,
  SendObject = 0x100D,
  InitiateCapture = 0x100E,
  FormatStore = 0x100F,
  ResetDevice = 0x1010,
  SelfTest = 0x1011,
  SetObjectProtection = 0x1012,
  PowerDown = 0x1013,
  GetDevicePropDesc = 0x1014,
  GetDevicePropValue = 0x1015,
  SetDevicePropValue = 0x1016,
  ResetDevicePropValue = 0x1017,
  TerminateOpenCapture = 0x1018,
  MoveObject = 0x1019,
  CopyObject = 0x101A,
  GetPartialObject = 0x101B,
  InitiateOpenCapture = 0x101C,
}

export enum PtpResponseCode {
  Undefined = 0x2000,
  OK = 0x2001,
  GeneralError = 0x2002,
  SessionNotOpen = 0x2003,
  InvalidTransactionID = 0x2004,
  OperationNotSupported = 0x2005,
  ParameterNotSupported = 0x2006,
  IncompleteTransfer = 0x2007,
  InvalidStorageId = 0x2008,
  InvalidObjectHandle = 0x2009,
  DeviceBusy = 0x2019,
}

export interface PtpPacket {
  length: number;
  type: PtpContainerType;
  containerType?: PtpContainerType;
  code: number;
  transactionId: number;
  params: number[];
  payload?: Uint8Array;
}

export interface CameraDeviceInfo {
  manufacturer: string;
  model: string;
  version: string;
  serialNumber: string;
  supportedOps: number[];
}

export const KNOWN_CAMERA_VENDORS: Record<number, string> = {
  0x054c: 'Sony',
  0x04a9: 'Canon',
  0x04b0: 'Nikon',
  0x04cb: 'Fujifilm',
  0x04da: 'Panasonic',
  0x07b4: 'Olympus/OM System',
  0x0a17: 'Pentax/Ricoh',
  0x25a7: 'Hasselblad',
  0x1686: 'Leica',
};

/**
 * Builds standard 12-to-32 byte PTP command container.
 */
export function buildPtpCommand(
  opCode: PtpOpCode,
  transactionId: number,
  params: number[] = []
): Uint8Array {
  const paramCount = Math.min(5, params.length);
  const totalLength = 12 + paramCount * 4;
  const buffer = new ArrayBuffer(totalLength);
  const view = new DataView(buffer);

  view.setUint32(0, totalLength, true); // Little endian length
  view.setUint16(4, PtpContainerType.Command, true);
  view.setUint16(6, opCode, true);
  view.setUint32(8, transactionId, true);

  for (let i = 0; i < paramCount; i++) {
    view.setUint32(12 + i * 4, params[i], true);
  }

  return new Uint8Array(buffer);
}

/**
 * Parses binary PTP container received from USB bulk endpoint.
 */
export function parsePtpPacket(input: Uint8Array | ArrayBuffer): PtpPacket | null {
  const data = input instanceof Uint8Array ? input : new Uint8Array(input);
  if (data.byteLength < 12) return null;
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);

  const length = view.getUint32(0, true);
  const type = view.getUint16(4, true) as PtpContainerType;
  const code = view.getUint16(6, true);
  const transactionId = view.getUint32(8, true);

  const paramBytes = Math.min(data.byteLength - 12, 20);
  const paramCount = Math.floor(paramBytes / 4);
  const params: number[] = [];

  for (let i = 0; i < paramCount; i++) {
    params.push(view.getUint32(12 + i * 4, true));
  }

  let payload: Uint8Array | undefined;
  if (type === PtpContainerType.Data && data.byteLength > 12) {
    payload = data.slice(12);
  }

  return {
    length,
    type,
    containerType: type,
    code,
    transactionId,
    params,
    payload,
  };
}

/**
 * Decodes standard null-terminated PTP Unicode string (length byte + UTF-16LE characters).
 */
export function decodePtpString(data: Uint8Array, offset = 0): { text: string; nextOffset: number } {
  if (offset >= data.length) return { text: '', nextOffset: offset };
  const numChars = data[offset];
  if (numChars === 0) return { text: '', nextOffset: offset + 1 };

  const byteLen = (numChars - 1) * 2; // Exclude null terminator
  const textOffset = offset + 1;
  const chars: string[] = [];

  const view = new DataView(data.buffer, data.byteOffset + textOffset, Math.min(byteLen, data.length - textOffset));
  for (let i = 0; i < view.byteLength; i += 2) {
    const code = view.getUint16(i, true);
    if (code !== 0) chars.push(String.fromCharCode(code));
  }

  return {
    text: chars.join(''),
    nextOffset: offset + 1 + numChars * 2,
  };
}

export function detectCameraVendor(vendorId: number): string {
  return KNOWN_CAMERA_VENDORS[vendorId] || 'Digital Camera';
}

export enum FocusStepDirection {
  Near = 1,
  Far = 2,
}

export enum FocusStepAmount {
  Micro = 1,
  Medium = 3,
  Coarse = 7,
}

export interface FocusBracketStep {
  index: number;
  direction: FocusStepDirection;
  stepAmount: FocusStepAmount;
  settleMs: number;
}

/**
 * Builds PTP focus stepping command container (vendor-extended 0x9205/0x9155).
 */
export function buildFocusStepCommand(
  direction: FocusStepDirection,
  amount: FocusStepAmount,
  transactionId: number
): Uint8Array {
  const stepParam = direction === FocusStepDirection.Near ? -amount : amount;
  return buildPtpCommand(0x9205 as PtpOpCode, transactionId, [stepParam & 0xffffffff]);
}

/**
 * Extracts raw JPEG frame from PTP live view stream by locating SOI (0xFFD8) and EOI (0xFFD9).
 */
export function extractJpegFromPtpPayload(payload: Uint8Array): Uint8Array | null {
  if (!payload || payload.length < 10) return null;

  let startIdx = -1;
  let endIdx = -1;

  for (let i = 0; i < payload.length - 1; i++) {
    if (payload[i] === 0xff && payload[i + 1] === 0xd8) {
      startIdx = i;
      break;
    }
  }

  if (startIdx === -1) return null;

  for (let i = payload.length - 2; i >= startIdx + 2; i--) {
    if (payload[i] === 0xff && payload[i + 1] === 0xd9) {
      endIdx = i + 2;
      break;
    }
  }

  if (endIdx === -1 || endIdx <= startIdx) {
    // Return from start to payload end if EOI is truncated across USB packets
    return payload.slice(startIdx);
  }

  return payload.slice(startIdx, endIdx);
}

/**
 * Generates an automated focus stacking bracket sequence plan.
 */
export function generateFocusBracketSequence(
  numShots: number,
  stepAmount: FocusStepAmount = FocusStepAmount.Micro,
  direction: FocusStepDirection = FocusStepDirection.Far
): FocusBracketStep[] {
  const count = Math.max(2, Math.min(50, numShots));
  const plan: FocusBracketStep[] = [];

  for (let i = 0; i < count; i++) {
    plan.push({
      index: i + 1,
      direction,
      stepAmount,
      settleMs: 150, // Mechanical settling time between motor steps
    });
  }

  return plan;
}
