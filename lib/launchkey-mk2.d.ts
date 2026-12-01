export type Mode = 'basic' | 'extended';
export type PadEffect = 'steady' | 'flash' | 'pulse';
export type TransportButton = 'rewind' | 'fastForward' | 'stop' | 'play' | 'loop' | 'record';
export type NavButton = 'trackLeft' | 'trackRight';
export type Section = 'pots' | 'sliders' | 'pads';

export declare const COLORS: {
  readonly OFF: 0;
  readonly WHITE: 3;
  readonly RED: 5;
  readonly BLUE: 45;
  readonly GREEN: 64;
};

/** Physical pad order: pads 1-8 are the top row, pads 9-16 the bottom row. */
export declare const PAD_NOTES: readonly number[];
export declare const SECTION_NOTES: { readonly pots: 13; readonly sliders: 14; readonly pads: 15 };

export interface KeyEvent {
  type: 'key';
  note: number;
  name: string;
  velocity: number;
  down: boolean;
}
export interface PadEvent {
  type: 'pad';
  pad: number;
  row: 1 | 2;
  col: number;
  note: number;
  name: string;
  velocity: number;
  down: boolean;
}
export interface PotEvent {
  type: 'pot';
  pot: number;
  value: number;
  normalized: number;
}
export interface SliderEvent {
  type: 'slider';
  slider: number;
  value: number;
  normalized: number;
}
export interface ButtonEvent {
  type: 'button';
  button: number;
  value: number;
  down: boolean;
}
export interface TransportEvent {
  type: 'transport';
  button: TransportButton;
  value: number;
  down: boolean;
}
export interface NavEvent {
  type: 'nav';
  button: NavButton;
  value: number;
  down: boolean;
}
export interface WheelEvent {
  type: 'wheel';
  wheel: 'pitch' | 'mod';
  value: number;
  raw?: number;
  normalized: number;
}
export interface RoundEvent {
  type: 'round';
  which: 'upper' | 'lower';
  value: number;
  down: boolean;
}
export interface SectionEvent {
  type: 'section';
  section: Section;
  on: boolean;
}
export interface ModeEvent {
  type: 'mode';
  extended: boolean;
}
export interface LedStatusEvent {
  type: 'ledStatus';
  pads: boolean;
  pots: boolean;
  sliders: boolean;
  muteSolo: boolean;
}
export interface ConnectEvent {
  type: 'connect';
  names: string[];
}
export interface DisconnectEvent {
  type: 'disconnect';
  names: string[];
}
export interface StateChangeEvent {
  type: 'statechange';
  connected: boolean;
  names: string[];
}
export interface RawEvent {
  type: 'raw';
  data: number[];
  hex: string;
  event: ControlEvent | null;
}

export type ControlEvent =
  | KeyEvent
  | PadEvent
  | PotEvent
  | SliderEvent
  | ButtonEvent
  | TransportEvent
  | NavEvent
  | WheelEvent
  | RoundEvent
  | SectionEvent
  | ModeEvent
  | LedStatusEvent;

export interface EventMap {
  key: KeyEvent;
  pad: PadEvent;
  pot: PotEvent;
  slider: SliderEvent;
  button: ButtonEvent;
  transport: TransportEvent;
  nav: NavEvent;
  wheel: WheelEvent;
  round: RoundEvent;
  section: SectionEvent;
  mode: ModeEvent;
  ledStatus: LedStatusEvent;
  connect: ConnectEvent;
  disconnect: DisconnectEvent;
  statechange: StateChangeEvent;
  raw: RawEvent;
}

export type EventName = keyof EventMap;

export declare function noteName(note: number): string;
export declare function padPosition(pad: number): { row: 1 | 2; col: number };
export declare function decodeMessage(data: Uint8Array | number[]): ControlEvent | null;
export declare function encodePad(
  pad: number,
  opts?: { color?: number; mode?: Mode; effect?: PadEffect },
): number[];
export declare function encodeRound(
  which: 'upper' | 'lower',
  opts?: { color?: number; mode?: Mode },
): number[];

export declare class LaunchkeyMk2 {
  constructor(opts?: { match?: RegExp });
  static readonly supported: boolean;
  readonly connected: boolean;
  readonly mode: Mode;
  readonly deviceNames: string[];
  connect(opts?: { timeout?: number }): Promise<this>;
  disconnect(): void;
  on<K extends EventName>(type: K, cb: (event: EventMap[K]) => void): () => void;
  off<K extends EventName>(type: K, cb: (event: EventMap[K]) => void): void;
  setPad(pad: number, color: number): void;
  setAllPads(color: number): void;
  setPadRow(row: 1 | 2, color: number): void;
  setPads(colors: Array<number | null>): void;
  setPadFlash(pad: number, color: number): void;
  setPadPulse(pad: number, color: number): void;
  setRound(which: 'upper' | 'lower', color: number): void;
  setMuteSolo(on: boolean): void;
  resetPads(): void;
  setMode(mode: Mode): void;
  requestStatus(): void;
  setSection(section: Section, on: boolean): void;
  sendClock(): void;
}
