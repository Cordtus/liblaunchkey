import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  decodeMessage,
  encodePad,
  encodeRound,
  noteName,
  padPosition,
  PAD_NOTES,
  SECTION_NOTES,
  COLORS,
} from './launchkey-mk2.js';

test('pad note map matches the hardware layout', () => {
  assert.equal(PAD_NOTES.length, 16);
  // top row pads 1-8
  assert.deepEqual(PAD_NOTES.slice(0, 8), [40, 41, 42, 43, 48, 49, 50, 51]);
  // bottom row pads 9-16
  assert.deepEqual(PAD_NOTES.slice(8), [36, 37, 38, 39, 44, 45, 46, 47]);
  assert.deepEqual(decodeMessage([0x99, 40, 100]), {
    type: 'pad',
    pad: 1,
    row: 1,
    col: 1,
    note: 40,
    name: 'E2',
    velocity: 100,
    down: true,
  });
  assert.deepEqual(decodeMessage([0x99, 36, 11]), {
    type: 'pad',
    pad: 9,
    row: 2,
    col: 1,
    note: 36,
    name: 'C2',
    velocity: 11,
    down: true,
  });
  assert.equal(decodeMessage([0x99, 52, 100]), null);
});

test('padPosition maps pad numbers to a two-row grid', () => {
  assert.deepEqual(padPosition(1), { row: 1, col: 1 });
  assert.deepEqual(padPosition(8), { row: 1, col: 8 });
  assert.deepEqual(padPosition(9), { row: 2, col: 1 });
  assert.deepEqual(padPosition(16), { row: 2, col: 8 });
  assert.throws(() => padPosition(0), RangeError);
  assert.throws(() => padPosition(17), RangeError);
});

test('noteName uses scientific pitch notation', () => {
  assert.equal(noteName(36), 'C2');
  assert.equal(noteName(60), 'C4');
  assert.equal(noteName(61), 'C#4');
  assert.equal(noteName(127), 'G9');
});

test('keys decode on channel 1 and note off wins', () => {
  assert.deepEqual(decodeMessage([0x90, 60, 127]), { type: 'key', note: 60, name: 'C4', velocity: 127, down: true });
  assert.deepEqual(decodeMessage([0x80, 60, 0]), { type: 'key', note: 60, name: 'C4', velocity: 0, down: false });
  // note on with velocity 0 is a release
  assert.deepEqual(decodeMessage([0x90, 60, 0]), { type: 'key', note: 60, name: 'C4', velocity: 0, down: false });
});

test('continuous controls decode to their physical index and normalised value', () => {
  assert.deepEqual(decodeMessage([0xb0, 21, 64]), { type: 'pot', pot: 1, value: 64, normalized: 64 / 127 });
  assert.deepEqual(decodeMessage([0xb0, 28, 0]), { type: 'pot', pot: 8, value: 0, normalized: 0 });
  assert.deepEqual(decodeMessage([0xb0, 41, 127]), { type: 'slider', slider: 1, value: 127, normalized: 1 });
  assert.deepEqual(decodeMessage([0xb0, 7, 10]), { type: 'slider', slider: 9, value: 10, normalized: 10 / 127 });
  assert.deepEqual(decodeMessage([0xb0, 1, 33]), { type: 'wheel', wheel: 'mod', value: 33, normalized: 33 / 127 });
  assert.deepEqual(decodeMessage([0xe0, 0, 64]), { type: 'wheel', wheel: 'pitch', value: 0, raw: 8192, normalized: 0 });
  assert.deepEqual(decodeMessage([0xe0, 0, 0]), { type: 'wheel', wheel: 'pitch', value: -8192, raw: 0, normalized: -1 });
});

test('buttons, transport, and nav decode by name', () => {
  assert.deepEqual(decodeMessage([0xb0, 51, 127]), { type: 'button', button: 1, value: 127, down: true });
  assert.deepEqual(decodeMessage([0xb0, 59, 0]), { type: 'button', button: 9, value: 0, down: false });
  assert.deepEqual(decodeMessage([0xb0, 115, 127]), { type: 'transport', button: 'play', value: 127, down: true });
  assert.deepEqual(decodeMessage([0xb0, 117, 127]), { type: 'transport', button: 'record', value: 127, down: true });
  assert.deepEqual(decodeMessage([0xb0, 103, 127]), { type: 'nav', button: 'trackLeft', value: 127, down: true });
  assert.deepEqual(decodeMessage([0xb0, 102, 127]), { type: 'nav', button: 'trackRight', value: 127, down: true });
});

test('mode echo and LED status decode on channel 16', () => {
  assert.deepEqual(decodeMessage([0x9f, 12, 127]), { type: 'mode', extended: true });
  assert.deepEqual(decodeMessage([0x8f, 12, 0]), { type: 'mode', extended: false });
  assert.deepEqual(decodeMessage([0x9f, 11, 15]), { type: 'ledStatus', pads: true, pots: true, sliders: true, muteSolo: true });
  assert.deepEqual(decodeMessage([0x8f, 11, 0]), { type: 'ledStatus', pads: false, pots: false, sliders: false, muteSolo: false });
});

test('round pads decode as CC in basic mode and note in extended mode', () => {
  assert.deepEqual(decodeMessage([0xb0, 104, 127]), { type: 'round', which: 'upper', value: 127, down: true });
  assert.deepEqual(decodeMessage([0xb0, 105, 0]), { type: 'round', which: 'lower', value: 0, down: false });
  assert.deepEqual(decodeMessage([0x9f, 104, 127]), { type: 'round', which: 'upper', value: 127, down: true });
  assert.deepEqual(decodeMessage([0x9f, 120, 127]), { type: 'round', which: 'lower', value: 127, down: true });
});

test('extended-mode pads decode to the same pad numbers', () => {
  assert.deepEqual(decodeMessage([0x9f, 96, 90]), {
    type: 'pad',
    pad: 1,
    row: 1,
    col: 1,
    note: 96,
    name: 'C7',
    velocity: 90,
    down: true,
  });
  assert.deepEqual(decodeMessage([0x9f, 112, 90]), {
    type: 'pad',
    pad: 9,
    row: 2,
    col: 1,
    note: 112,
    name: 'E8',
    velocity: 90,
    down: true,
  });
  assert.equal(decodeMessage([0x9f, 105, 90]), null);
});

test('InControl section toggles decode on channel 16', () => {
  assert.deepEqual(SECTION_NOTES, { pots: 13, sliders: 14, pads: 15 });
  assert.deepEqual(decodeMessage([0x9f, 13, 127]), { type: 'section', section: 'pots', on: true });
  assert.deepEqual(decodeMessage([0x9f, 14, 0]), { type: 'section', section: 'sliders', on: false });
  assert.deepEqual(decodeMessage([0x9f, 15, 127]), { type: 'section', section: 'pads', on: true });
});

test('transport and nav also decode on channel 16 in extended mode', () => {
  assert.deepEqual(decodeMessage([0xbf, 115, 127]), { type: 'transport', button: 'play', value: 127, down: true });
  assert.deepEqual(decodeMessage([0xbf, 102, 127]), { type: 'nav', button: 'trackRight', value: 127, down: true });
});

test('decodeMessage rejects short or empty data', () => {
  assert.equal(decodeMessage([]), null);
  assert.equal(decodeMessage([0x90]), null);
  assert.equal(decodeMessage([0x90, 60]), null);
  assert.equal(decodeMessage(undefined), null);
});

test('pad LED encoding uses the right note and channel per effect', () => {
  assert.deepEqual(encodePad(1, { color: COLORS.RED }), [0x9f, 40, 5]);
  assert.deepEqual(encodePad(9, { color: COLORS.BLUE }), [0x9f, 36, 45]);
  assert.deepEqual(encodePad(4, { color: COLORS.BLUE, effect: 'flash' }), [0x91, 43, 45]);
  assert.deepEqual(encodePad(4, { color: COLORS.BLUE, effect: 'pulse' }), [0x92, 43, 45]);
  assert.deepEqual(encodePad(1, { color: COLORS.GREEN, mode: 'extended' }), [0x9f, 96, 64]);
  assert.deepEqual(encodePad(9, { color: COLORS.WHITE, mode: 'extended' }), [0x9f, 112, 3]);
  assert.deepEqual(encodePad(1, { color: 300 }), [0x9f, 40, 127]);
  assert.throws(() => encodePad(0), RangeError);
  assert.throws(() => encodePad(17), RangeError);
});

test('round pad encoding switches from CC to note in extended mode', () => {
  assert.deepEqual(encodeRound('upper', { color: 5 }), [0xbf, 104, 5]);
  assert.deepEqual(encodeRound('lower', { color: 45 }), [0xbf, 105, 45]);
  assert.deepEqual(encodeRound('upper', { color: 5, mode: 'extended' }), [0x9f, 104, 5]);
  assert.deepEqual(encodeRound('lower', { color: 45, mode: 'extended' }), [0x9f, 120, 45]);
  assert.throws(() => encodeRound('left'), RangeError);
});
