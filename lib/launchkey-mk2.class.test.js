import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { LaunchkeyMk2, COLORS } from './launchkey-mk2.js';

const realNavigator = globalThis.navigator;

function makePort(name, type) {
  return {
    name,
    type,
    manufacturer: 'Focusrite A.E. Ltd',
    state: 'connected',
    onmidimessage: null,
    sent: [],
    send(bytes) {
      this.sent.push(Array.from(bytes));
    },
  };
}

function makeAccess(ports) {
  return {
    inputs: new Map(ports.filter((p) => p.type === 'input').map((p, i) => [String(i), p])),
    outputs: new Map(ports.filter((p) => p.type === 'output').map((p, i) => [String(i), p])),
    onstatechange: null,
  };
}

function install(access) {
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    writable: true,
    value: { requestMIDIAccess: async () => access },
  });
}

afterEach(() => {
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    writable: true,
    value: realNavigator,
  });
});

function rig() {
  const inA = makePort('Launchkey MK2 49 MIDI', 'input');
  const inB = makePort('Launchkey MK2 49 InControl', 'input');
  const outA = makePort('Launchkey MK2 49 MIDI', 'output');
  const outB = makePort('Launchkey MK2 49 InControl', 'output');
  const access = makeAccess([inA, inB, outA, outB]);
  install(access);
  return { access, inA, inB, outA, outB };
}

test('class connects, broadcasts LEDs, and switches mode immediately', async () => {
  const { outA, outB } = rig();
  const lk = new LaunchkeyMk2();
  await lk.connect();

  assert.equal(lk.connected, true);
  assert.deepEqual(lk.deviceNames.sort(), ['Launchkey MK2 49 InControl', 'Launchkey MK2 49 MIDI']);

  lk.setPad(1, COLORS.RED);
  assert.deepEqual(outA.sent.at(-1), [0x9f, 40, 5]);
  assert.deepEqual(outB.sent.at(-1), [0x9f, 40, 5]);

  lk.setMode('extended');
  assert.equal(lk.mode, 'extended');
  assert.deepEqual(outA.sent.at(-1), [0x9f, 12, 127]);
  lk.setPad(1, COLORS.RED);
  assert.deepEqual(outA.sent.at(-1), [0x9f, 96, 5]);

  lk.disconnect();
  assert.equal(lk.connected, false);
  assert.equal(lk.mode, 'basic');
});

test('input listeners can unsubscribe and receive decoded payloads', async () => {
  const { inA } = rig();
  const lk = new LaunchkeyMk2();
  await lk.connect();

  const seen = [];
  const off = lk.on('pad', (event) => seen.push(event));
  inA.onmidimessage({ data: new Uint8Array([0x99, 40, 100]) });
  assert.equal(seen.length, 1);
  assert.equal(seen[0].pad, 1);
  assert.equal(seen[0].name, 'E2');

  off();
  inA.onmidimessage({ data: new Uint8Array([0x99, 41, 100]) });
  assert.equal(seen.length, 1);
});

test('disconnect clears connected state and emits one event', async () => {
  const { access, inA, inB, outA, outB } = rig();
  const lk = new LaunchkeyMk2();
  await lk.connect();

  const events = [];
  lk.on('disconnect', (event) => events.push(event));
  for (const port of [inA, inB, outA, outB]) port.state = 'disconnected';
  access.onstatechange();

  assert.equal(lk.connected, false);
  assert.equal(events.length, 1);
});

test('connect rejects when no Launchkey is present', async () => {
  install(makeAccess([makePort('Launchpad Pro', 'input'), makePort('Launchpad Pro', 'output')]));
  const lk = new LaunchkeyMk2();
  await assert.rejects(lk.connect({ timeout: 10 }), /No Launchkey found/);
  assert.equal(lk.connected, false);
});

test('default match accepts the truncated Linux port name', async () => {
  const inA = makePort('USB Device 0x1235:0x7c Launchke', 'input');
  const outA = makePort('USB Device 0x1235:0x7c Launchke', 'output');
  install(makeAccess([inA, outA]));
  const lk = new LaunchkeyMk2();
  await lk.connect({ timeout: 50 });
  assert.equal(lk.connected, true);
});

test('bulk LED helpers send the expected messages', async () => {
  const { outA } = rig();
  const lk = new LaunchkeyMk2();
  await lk.connect();

  outA.sent.length = 0;
  lk.setPadRow(1, COLORS.WHITE);
  assert.equal(outA.sent.length, 8);
  assert.deepEqual(outA.sent[0], [0x9f, 40, 3]);

  outA.sent.length = 0;
  lk.setPads([COLORS.RED, ...Array(14).fill(null), COLORS.BLUE]);
  assert.equal(outA.sent.length, 2);
  assert.deepEqual(outA.sent[0], [0x9f, 40, 5]);
  assert.deepEqual(outA.sent[1], [0x9f, 47, 45]);

  outA.sent.length = 0;
  lk.sendClock();
  assert.deepEqual(outA.sent.at(-1), [0xf8]);

  assert.throws(() => lk.setSection('keys', true), RangeError);
  assert.throws(() => lk.setMode('daw'), RangeError);
  assert.throws(() => lk.setPadRow(3, 1), RangeError);
  assert.throws(() => lk.setPads([1, 2, 3]), RangeError);
});
