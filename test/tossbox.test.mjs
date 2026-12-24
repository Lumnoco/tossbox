import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createYard, outline } from '../tossbox.js';

let seed = 3;
const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646, mid = (n) => (rnd() - 0.5) * n;
const WALLS = { left: -4, right: 4, back: -10, front: 2.3 };
const yardWith = (toss, walls = WALLS) => { const yard = createYard({ gravity: 14 }); yard.walls(walls); return [yard, yard.toss(toss)]; };
const run = (yard, seconds, hz = 60, each = () => {}) => { for (let i = 0; i < Math.round(seconds * hz); i++) { yard.step(1 / hz); each(); } };
const wild = () => ({ position: { x: mid(4), y: 0.5 + rnd(), z: mid(3) - 2 }, half: { x: 0.05 + rnd() * 0.3, y: 0.004 + rnd() * 0.2, z: 0.05 + rnd() * 0.3 }, velocity: { x: mid(12), y: mid(14), z: mid(16) }, spin: { x: mid(24), y: mid(24), z: mid(24) }, bounce: rnd() * 0.6 });
/** The lowest, or any furthest, corner of a box. */
function reach({ rotation: { x, y, z, w } }, h) {
  return {
    x: Math.abs(1 - 2 * (y * y + z * z)) * h.x + Math.abs(2 * (x * y - z * w)) * h.y + Math.abs(2 * (x * z + y * w)) * h.z,
    y: Math.abs(2 * (x * y + z * w)) * h.x + Math.abs(1 - 2 * (x * x + z * z)) * h.y + Math.abs(2 * (y * z - x * w)) * h.z,
    z: Math.abs(2 * (x * z - y * w)) * h.x + Math.abs(2 * (y * z + x * w)) * h.y + Math.abs(1 - 2 * (x * x + y * y)) * h.z,
  };
}

test('in the air it follows the textbook curve', () => {
  const [yard, box] = yardWith({ position: { x: 0, y: 5, z: 0 }, half: { x: 0.1, y: 0.1, z: 0.1 }, velocity: { x: 1, y: 3, z: -2 } }, {});
  run(yard, 0.5);
  const t = box.position.x; // what it shows runs up to one step behind
  assert.ok(t > 0.5 - 1 / 239 && t <= 0.5 + 1e-9 && Math.abs(box.position.z + 2 * t) < 1e-6);
  assert.ok(Math.abs(box.position.y - (5 + 3 * t - 7 * t * t)) < 0.02, `${box.position.y}`);
});

test('200 wild throws all come to rest on the floor, inside the walls', () => {
  for (let i = 0; i < 200; i++) {
    const thrown = wild(), [yard, box] = yardWith(thrown);
    run(yard, 8);
    const r = reach(box, thrown.half), p = box.position;
    assert.ok(box.resting, `throw ${i} never stopped`);
    assert.ok(Math.abs(p.y - r.y) < 0.006, `throw ${i} floats or sinks ${p.y - r.y}`);
    assert.ok(p.x - r.x > -4.01 && p.x + r.x < 4.01 && p.z - r.z > -10.01 && p.z + r.z < 2.31, `throw ${i} left the yard`);
  }
});

test('hitting things never makes a box fly higher or faster than its throw allows', () => {
  for (let i = 0; i < 200; i++) {
    const thrown = wild(), [yard, box] = yardWith(thrown), { spin: s, velocity: v } = box, h = thrown.half;
    const flight = () => (v.x ** 2 + v.y ** 2 + v.z ** 2) / 2 + 14 * box.position.y; // for a weight of 1
    const [, b, c] = [h.x, h.y, h.z].sort((m, n) => m - n);
    const all = flight() + ((s.x ** 2 + s.y ** 2 + s.z ** 2) * (b * b + c * c)) / 6; // with the most its spin could give back
    run(yard, 6, 60, () => assert.ok(flight() < all * 1.01 + 0.05 + (14 * Math.abs(v.y)) / 240, `throw ${i}: ${flight()} from ${all}`));
  }
});

test('the floor and walls stop even a very fast box', () => {
  const [yard, box] = yardWith({ position: { x: 0, y: 1, z: 0 }, half: { x: 0.1, y: 0.02, z: 0.1 }, velocity: { x: 300, y: -300, z: 100 } });
  run(yard, 4, 60, () => assert.ok(box.position.y > -0.02 && box.position.x < 4.02 && box.position.z < 2.32));
});

test('a throw ends in exactly the same place at any frame rate', () => {
  const thrown = { position: { x: 0, y: 0.3, z: 2 }, half: { x: 0.2, y: 0.12, z: 0.15 }, velocity: { x: 0.5, y: 5, z: -6 }, spin: { x: -8, y: 1, z: 1 }, airDrag: 0.1, spinDrag: 0.6 };
  const end = (hz) => { const [yard, box] = yardWith(thrown); run(yard, 6, hz); assert.ok(box.resting); return { ...box.position }; };
  const flying = (hz) => { const [yard, box] = yardWith(thrown); run(yard, 0.5, hz); return box.position; };
  for (const hz of [30, 90, 120, 144, 37]) assert.deepEqual(end(hz), end(60), `${hz}`);
  for (const hz of [30, 90, 120, 144]) { const a = flying(60), b = flying(hz); assert.ok(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < 1e-3, `${hz}`); }
});

test('between two steps it moves smoothly', () => {
  const [yard, box] = yardWith({ position: { x: 0, y: 50, z: 0 }, half: { x: 0.1, y: 0.1, z: 0.1 }, velocity: { x: 1, y: 0, z: 0 } }, {});
  run(yard, 0.1, 1000);
  let was = box.position.x;
  for (let i = 0; i < 50; i++) { yard.step(0.001); assert.ok(Math.abs(box.position.x - was - 0.001) < 1e-6); was = box.position.x; }
});

test('spinning about its middle axis, a flat thing flips over by itself; about its long or short one it does not', () => {
  const flips = (spin) => {
    const yard = createYard({ gravity: 0 }), box = yard.toss({ position: { x: 0, y: 99, z: 0 }, half: { x: 0.35, y: 0.03, z: 0.15 }, spin });
    let least = 1; // how far the axis it spins about still points the way it did
    run(yard, 8, 60, () => { const { x, y, z } = box.rotation; least = Math.min(least, spin.x > 1 ? 1 - 2 * (y * y + z * z) : spin.y > 1 ? 1 - 2 * (x * x + z * z) : 1 - 2 * (x * x + y * y)); });
    return least < -0.9;
  };
  assert.equal(flips({ x: 0.02, y: 0.02, z: 9 }), true);
  assert.equal(flips({ x: 9, y: 0.02, z: 0.02 }), false);
  assert.equal(flips({ x: 0.02, y: 9, z: 0.02 }), false);
});

test('spinning in the air for five seconds, it spins no harder than at the start', () => {
  const cross = (a, b) => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
  for (let i = 0; i < 60; i++) {
    const half = { x: 0.05 + rnd() * 0.3, y: 0.004 + rnd() * 0.2, z: 0.05 + rnd() * 0.3 }, yard = createYard({ gravity: 0 });
    const thing = yard.toss({ position: { x: 0, y: 99, z: 0 }, half, spin: { x: mid(24), y: mid(24), z: mid(24) } });
    const energy = () => { // in its own axes
      const { x, y, z, w } = thing.rotation, back = { x: -x, y: -y, z: -z }, s = thing.spin, t = cross(back, s), u = cross(back, t);
      const l = { x: s.x + 2 * (w * t.x + u.x), y: s.y + 2 * (w * t.y + u.y), z: s.z + 2 * (w * t.z + u.z) }, { x: a, y: b, z: c } = half;
      return l.x ** 2 * (b * b + c * c) + l.y ** 2 * (a * a + c * c) + l.z ** 2 * (a * a + b * b);
    };
    // What shows runs one step behind, so read it where the two agree: a hair after a step.
    yard.step(1 / 240);
    const start = energy();
    let most = 0;
    for (let k = 0; k < 1200; k++) { yard.step(1 / 240); most = Math.max(most, energy()); }
    assert.ok(most < start * 1.35 && energy() < start * 1.35, `${most / start}`);
  }
});

test('it lands on its own outline, not on a box round it', () => {
  const ball = [];
  for (let i = 0; i < 2000; i++) { const y = 1 - (2 * i) / 1999, o = Math.sqrt(1 - y * y); ball.push({ x: 0.2 * o * Math.cos(i * 2.4), y: 0.2 * y, z: 0.2 * o * Math.sin(i * 2.4) }); }
  const points = outline(ball, 60);
  assert.ok(points.length > 40 && points.length <= 60, `${points.length}`);
  const far = (shape) => { const [yard, thing] = yardWith({ position: { x: 0, y: 0.5, z: 0 }, half: { x: 0.2, y: 0.2, z: 0.2 }, velocity: { x: 0, y: 0, z: -3 }, points: shape }, {}); run(yard, 10); assert.ok(thing.resting && thing.position.y > 0.175 && thing.position.y < 0.21, `${thing.position.y}`); return -thing.position.z; };
  assert.ok(far(points) > far(undefined) * 1.5, `a ball rolls ${far(points)}, a box ${far(undefined)}`);
});

test('a box keeps its eight corners when you ask for its outline', () => {
  const box = [];
  for (let x = -5; x <= 5; x++) for (let y = -5; y <= 5; y++) for (let z = -5; z <= 5; z++) box.push({ x, y: y / 10, z: z / 2 });
  const corners = outline(box).filter((p) => Math.abs(p.x) === 5 && Math.abs(p.y) === 0.5 && Math.abs(p.z) === 2.5);
  assert.equal(corners.length, 8);
});

test('looking ahead says exactly where it will end up, and moves nothing', () => {
  for (let i = 0; i < 50; i++) {
    const [yard, box] = yardWith(wild());
    yard.step(0.1);
    const before = structuredClone(box), path = yard.lookAhead(box, { seconds: 10 });
    assert.deepEqual(structuredClone(box), before);
    run(yard, 10);
    assert.deepEqual(path.at(-1).position, { ...box.position });
  }
});

test('a box at rest stays put, and moving the walls wakes it', () => {
  const [yard, box] = yardWith({ position: { x: 2, y: 0.3, z: 0 }, half: { x: 0.1, y: 0.1, z: 0.1 } });
  run(yard, 3);
  const was = { ...box.position };
  run(yard, 3);
  assert.deepEqual({ ...box.position }, was);
  yard.walls({ ...WALLS, right: 1.5 });
  assert.equal(box.resting, false);
  run(yard, 3);
  assert.ok(box.position.x < 1.41, `${box.position.x}`);
});

test('it keeps its own copy of what you pass in, and lets go of removed boxes', () => {
  const position = { x: 0, y: 1, z: 0 }, [yard, box] = yardWith({ position, half: { x: 0.1, y: 0.1, z: 0.1 } });
  yard.step(0.1);
  assert.equal(position.y, 1);
  yard.remove(box);
  const { y } = box.position;
  yard.step(0.1);
  assert.equal(box.position.y, y);
  yard.step(0); yard.step(NaN);
  assert.deepEqual(yard.lookAhead(box), []);
});
