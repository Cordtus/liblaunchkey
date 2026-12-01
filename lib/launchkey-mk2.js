/**
 * Launchkey Mk2 Web MIDI library.
 *
 * Inputs: keys, 16 velocity pads, 8 pots, 9 sliders, buttons, 2 wheels.
 * Outputs: RGB pad LEDs (steady, flash, pulse), round pad LEDs, mute/solo LED.
 *
 * Basic mode by default, with Extended-mode pad and section decode.
 * See README.md for the control map and usage.
 */

export const COLORS = Object.freeze({
  OFF: 0,
  WHITE: 3,
  RED: 5,
  BLUE: 45,
  GREEN: 64,
});

/** Physical pad order: pads 1-8 are the top row, pads 9-16 the bottom row. */
export const PAD_NOTES = Object.freeze([40, 41, 42, 43, 48, 49, 50, 51, 36, 37, 38, 39, 44, 45, 46, 47]);
const EXT_PAD_NOTES = Object.freeze([96, 97, 98, 99, 100, 101, 102, 103, 112, 113, 114, 115, 116, 117, 118, 119]);

/** InControl section toggle notes on channel 16 (Extended mode). */
export const SECTION_NOTES = Object.freeze({ pots: 13, sliders: 14, pads: 15 });

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const PAD_BY_NOTE = new Map(PAD_NOTES.map((note, i) => [note, i + 1]));
const EXT_PAD_BY_NOTE = new Map(EXT_PAD_NOTES.map((note, i) => [note, i + 1]));

const POT_CC = [21, 22, 23, 24, 25, 26, 27, 28];
const SLIDER_CC = [41, 42, 43, 44, 45, 46, 47, 48];
const BUTTON_CC = [51, 52, 53, 54, 55, 56, 57, 58, 59];
const TRANSPORT_CC = { 112: 'rewind', 113: 'fastForward', 114: 'stop', 115: 'play', 116: 'loop', 117: 'record' };
const NAV_CC = { 103: 'trackLeft', 102: 'trackRight' };

const LED_ON = 0x9f;
const LED_FLASH = 0x91;
const LED_PULSE = 0x92;
const CLOCK = 0xf8;

const clamp7 = (v) => (v < 0 ? 0 : v > 127 ? 127 : Math.round(v));
const norm = (v) => v / 127;
const hex = (data) => Array.from(data, (b) => b.toString(16).toUpperCase().padStart(2, '0')).join(' ');
const ledStatus = (bits) => ({
  pads: !!(bits & 8),
  pots: !!(bits & 4),
  sliders: !!(bits & 2),
  muteSolo: !!(bits & 1),
});

/** Note number to scientific pitch name. 60 -> "C4". */
export function noteName(note) {
  return NOTE_NAMES[note % 12] + (Math.floor(note / 12) - 1);
}

/** Pad number (1-16) to grid position. Row 1 is the top row. */
export function padPosition(pad) {
  if (pad < 1 || pad > 16) throw new RangeError('pad must be 1..16');
  return { row: pad <= 8 ? 1 : 2, col: ((pad - 1) % 8) + 1 };
}

/**
 * Decode one MIDI message into a control event, or null when the message is
 * not part of the Launchkey map.
 * @param {Uint8Array|number[]} data
 */
export function decodeMessage(data) {
  if (!data || data.length < 3) return null;
  const status = data[0];
  const type = status & 0xf0;
  const ch = status & 0x0f;

  if (type === 0x90 || type === 0x80) {
    const note = data[1];
    const velocity = type === 0x80 ? 0 : data[2];
    const down = velocity > 0;
    if (ch === 9) {
      const pad = PAD_BY_NOTE.get(note);
      if (!pad) return null;
      return { type: 'pad', pad, ...padPosition(pad), note, name: noteName(note), velocity, down };
    }
    if (ch === 0) return { type: 'key', note, name: noteName(note), velocity, down };
    if (ch === 15) {
      if (note === 12) return { type: 'mode', extended: down };
      if (note === 11) return { type: 'ledStatus', ...ledStatus(velocity) };
      if (note === 13) return { type: 'section', section: 'pots', on: down };
      if (note === 14) return { type: 'section', section: 'sliders', on: down };
      if (note === 15) return { type: 'section', section: 'pads', on: down };
      if (note === 104) return { type: 'round', which: 'upper', value: velocity, down };
      if (note === 120) return { type: 'round', which: 'lower', value: velocity, down };
      const pad = EXT_PAD_BY_NOTE.get(note);
      if (pad) return { type: 'pad', pad, ...padPosition(pad), note, name: noteName(note), velocity, down };
    }
    return null;
  }

  if (type === 0xb0) {
    const cc = data[1];
    const value = data[2];
    const down = value > 0;
    if (ch === 15 && cc === 11) return { type: 'ledStatus', ...ledStatus(value) };
    if (ch === 15) {
      if (TRANSPORT_CC[cc]) return { type: 'transport', button: TRANSPORT_CC[cc], value, down };
      if (NAV_CC[cc]) return { type: 'nav', button: NAV_CC[cc], value, down };
      return null;
    }
    if (ch !== 0) return null;
    if (cc === 1) return { type: 'wheel', wheel: 'mod', value, normalized: norm(value) };
    if (cc === 104) return { type: 'round', which: 'upper', value, down };
    if (cc === 105) return { type: 'round', which: 'lower', value, down };
    if (cc === 7) return { type: 'slider', slider: 9, value, normalized: norm(value) };
    const pot = POT_CC.indexOf(cc);
    if (pot >= 0) return { type: 'pot', pot: pot + 1, value, normalized: norm(value) };
    const slider = SLIDER_CC.indexOf(cc);
    if (slider >= 0) return { type: 'slider', slider: slider + 1, value, normalized: norm(value) };
    const button = BUTTON_CC.indexOf(cc);
    if (button >= 0) return { type: 'button', button: button + 1, value, down };
    if (TRANSPORT_CC[cc]) return { type: 'transport', button: TRANSPORT_CC[cc], value, down };
    if (NAV_CC[cc]) return { type: 'nav', button: NAV_CC[cc], value, down };
    return null;
  }

  if (type === 0xe0 && ch === 0) {
    const raw = (data[2] << 7) | data[1];
    const value = raw - 8192;
    return { type: 'wheel', wheel: 'pitch', value, raw, normalized: value / 8192 };
  }

  return null;
}

/**
 * Encode a pad LED message.
 * @param {number} pad 1-16
 * @param {{ color?: number, mode?: 'basic'|'extended', effect?: 'steady'|'flash'|'pulse' }} [opts]
 */
export function encodePad(pad, { color = COLORS.WHITE, mode = 'basic', effect = 'steady' } = {}) {
  const notes = mode === 'extended' ? EXT_PAD_NOTES : PAD_NOTES;
  const note = notes[pad - 1];
  if (note == null) throw new RangeError('pad must be 1..16');
  const status = effect === 'flash' ? LED_FLASH : effect === 'pulse' ? LED_PULSE : LED_ON;
  return [status, note, clamp7(color)];
}

/**
 * Encode a round pad LED message.
 * @param {'upper'|'lower'} which
 * @param {{ color?: number, mode?: 'basic'|'extended' }} [opts]
 */
export function encodeRound(which, { color = COLORS.WHITE, mode = 'basic' } = {}) {
  if (which !== 'upper' && which !== 'lower') throw new RangeError('which must be upper or lower');
  if (mode === 'extended') return [LED_ON, which === 'upper' ? 104 : 120, clamp7(color)];
  return [0xbf, which === 'upper' ? 104 : 105, clamp7(color)];
}

export class LaunchkeyMk2 {
  #access = null;
  #inputs = new Set();
  #outputs = new Set();
  #listeners = new Map();
  #waiters = new Set();
  #connected = false;
  #mode = 'basic';
  #match;

  /** @param {{ match?: RegExp }} [opts] */
  constructor({ match = /launchkey|launchke/i } = {}) {
    this.#match = match;
  }

  static get supported() {
    return typeof navigator !== 'undefined' && typeof navigator.requestMIDIAccess === 'function';
  }

  get connected() {
    return this.#connected;
  }

  get mode() {
    return this.#mode;
  }

  get deviceNames() {
    return [...new Set([...this.#inputs, ...this.#outputs].map((p) => p.name).filter(Boolean))];
  }

  /**
   * Request MIDI access and wait for a matching device.
   * @param {{ timeout?: number }} [opts]
   */
  async connect({ timeout = 8000 } = {}) {
    if (!LaunchkeyMk2.supported) throw new Error('Web MIDI is not supported in this browser');
    this.#access = await navigator.requestMIDIAccess();
    this.#access.onstatechange = () => this.#scan();
    this.#scan();
    if (this.#connected) return this;
    await new Promise((resolve, reject) => {
      const waiter = () => {
        clearTimeout(timer);
        resolve();
      };
      const timer = setTimeout(() => {
        this.#waiters.delete(waiter);
        reject(new Error('No Launchkey found'));
      }, timeout);
      this.#waiters.add(waiter);
    });
    return this;
  }

  /** Subscribe to an event. Returns an unsubscribe function. */
  on(type, cb) {
    if (!this.#listeners.has(type)) this.#listeners.set(type, new Set());
    this.#listeners.get(type).add(cb);
    return () => this.off(type, cb);
  }

  off(type, cb) {
    this.#listeners.get(type)?.delete(cb);
  }

  disconnect() {
    const wasConnected = this.#connected;
    for (const input of this.#inputs) input.onmidimessage = null;
    if (this.#access) this.#access.onstatechange = null;
    this.#inputs.clear();
    this.#outputs.clear();
    this.#connected = false;
    this.#access = null;
    this.#mode = 'basic';
    if (wasConnected) {
      this.#emit('disconnect', { names: [] });
      this.#emit('statechange', { connected: false, names: [] });
    }
  }

  /** Steady colour on one pad (1-16). */
  setPad(pad, color) {
    this.#send(encodePad(pad, { color, mode: this.#mode }));
  }

  /** Steady colour on all pads. */
  setAllPads(color) {
    for (let pad = 1; pad <= 16; pad++) this.setPad(pad, color);
  }

  /** Steady colour on one row (1 = top, 2 = bottom). */
  setPadRow(row, color) {
    if (row !== 1 && row !== 2) throw new RangeError('row must be 1 or 2');
    const start = row === 1 ? 1 : 9;
    for (let pad = start; pad < start + 8; pad++) this.setPad(pad, color);
  }

  /** Steady colours for all pads. Pass null to leave a pad alone. */
  setPads(colors) {
    if (colors.length !== 16) throw new RangeError('setPads needs 16 colours');
    for (let i = 0; i < 16; i++) if (colors[i] != null) this.setPad(i + 1, colors[i]);
  }

  /** Flash one pad between its current colour and `color`. */
  setPadFlash(pad, color) {
    this.#send(encodePad(pad, { color, mode: this.#mode, effect: 'flash' }));
  }

  /** Pulse one pad. */
  setPadPulse(pad, color) {
    this.#send(encodePad(pad, { color, mode: this.#mode, effect: 'pulse' }));
  }

  setRound(which, color) {
    this.#send(encodeRound(which, { color, mode: this.#mode }));
  }

  setMuteSolo(on) {
    this.#send([0xbf, 59, on ? 127 : 0]);
  }

  resetPads() {
    this.#send([0xbf, 0, 0]);
  }

  /** Enter 'extended' or 'basic' mode. Echoes arrive as a 'mode' event. */
  setMode(mode) {
    if (mode !== 'basic' && mode !== 'extended') throw new RangeError('mode must be basic or extended');
    this.#mode = mode;
    this.#send([LED_ON, 12, mode === 'extended' ? 127 : 0]);
  }

  /** Ask the device which sections are in InControl mode. */
  requestStatus() {
    this.#send([LED_ON, 11, 0]);
  }

  /** Toggle a section into or out of InControl mode (Extended mode). */
  setSection(section, on) {
    const note = SECTION_NOTES[section];
    if (note == null) throw new RangeError('section must be pots, sliders, or pads');
    this.#send([LED_ON, note, on ? 127 : 0]);
  }

  /** Send one MIDI clock tick. Flash and pulse use 24 ticks per beat. */
  sendClock() {
    this.#send([CLOCK]);
  }

  #matches(port) {
    const re = this.#match;
    re.lastIndex = 0;
    const byName = re.test(port.name || '');
    re.lastIndex = 0;
    const byMaker = re.test(port.manufacturer || '');
    return byName || byMaker;
  }

  #scan() {
    if (!this.#access) return;
    const inputs = new Set();
    const outputs = new Set();
    for (const port of this.#access.inputs.values()) {
      if (port.state !== 'disconnected' && this.#matches(port)) inputs.add(port);
    }
    for (const port of this.#access.outputs.values()) {
      if (port.state !== 'disconnected' && this.#matches(port)) outputs.add(port);
    }

    for (const port of this.#inputs) if (!inputs.has(port)) port.onmidimessage = null;
    for (const port of inputs) {
      if (!this.#inputs.has(port)) port.onmidimessage = (event) => this.#handle(event.data);
    }

    const wasConnected = this.#connected;
    this.#inputs = inputs;
    this.#outputs = outputs;
    this.#connected = inputs.size > 0 && outputs.size > 0;

    if (this.#connected && !wasConnected) {
      for (const waiter of this.#waiters) waiter();
      this.#waiters.clear();
      this.#emit('connect', { names: this.deviceNames });
      this.#emit('statechange', { connected: true, names: this.deviceNames });
    } else if (!this.#connected && wasConnected) {
      this.#emit('disconnect', { names: [] });
      this.#emit('statechange', { connected: false, names: [] });
    }
  }

  #handle(data) {
    const message = decodeMessage(data);
    if (this.#listeners.has('raw')) this.#emit('raw', { data: Array.from(data), hex: hex(data), event: message });
    if (!message) return;
    if (message.type === 'mode') this.#mode = message.extended ? 'extended' : 'basic';
    this.#emit(message.type, message);
  }

  #emit(type, payload) {
    for (const cb of this.#listeners.get(type) ?? []) {
      try {
        cb(payload);
      } catch (error) {
        console.error('[launchkey] listener failed', error);
      }
    }
  }

  #send(bytes) {
    for (const output of this.#outputs) {
      try {
        output.send(bytes);
      } catch (error) {
        console.error('[launchkey] send failed', error);
      }
    }
  }
}
