import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createYard } from '../tossbox.js';

let seed = 3;
const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646, mid = (n) => (rnd() - 0.5) * n;
const WALLS = { left: -4, right: 4, back: -10, front: 2.3 };
const yardWith = (toss, walls = WALLS) => { const yard = createYard({ gravity: 14 }); yard.walls(walls); return [yard, yard.toss(toss)]; };
const run = (yard, seconds, hz = 60, each = () => {}) => { for (let i = 0; i < Math.round(seconds * hz); i++) { yard.step(1 / hz); each(); } };
const wild = () => ({ position: { x: mid(4), y: 0.5 + rnd(), z: mid(3) - 2 }, half: { x: 0.05 + rnd() * 0.3, y: 0.004 + rnd() * 0.2, z: 0.05 + rnd() * 0.3 }, velocity: { x: mid(12), y: mid(14), z: mid(16) }, spin: { x: mid(24), y: mid(24), z: mid(24) }, bounce: rnd() * 0.6 });
/** The lowest, or any furthest, corner of a box. */
function reach({ rotation: { x, y, z, w }, half: h }) {
  return {
    x: Math.abs(1 - 2 * (y * y + z * z)) * h.x + Math.abs(2 * (x * y - z * w)) * h.y + Math.abs(2 * (x * z + y * w)) * h.z,
    y: Math.abs(2 * (x * y + z * w)) * h.x + Math.abs(1 - 2 * (x * x + z * z)) * h.y + Math.abs(2 * (y * z - x * w)) * h.z,
    z: Math.abs(2 * (x * z - y * w)) * h.x + Math.abs(2 * (y * z + x * w)) * h.y + Math.abs(1 - 2 * (x * x + y * y)) * h.z,
  };
}

test('in the air it follows the textbook curve', () => {
  const [yard, box] = yardWith({ position: { x: 0, y: 5, z: 0 }, half: { x: 0.1, y: 0.1, z: 0.1 }, velocity: { x: 1, y: 3, z: -2 } }, {});
  run(yard, 0.5);
  assert.ok(Math.abs(box.position.x - 0.5) < 1e-6 && Math.abs(box.position.z + 1) < 1e-6);
  assert.ok(Math.abs(box.position.y - (5 + 1.5 - 7 * 0.25)) < 0.02, `${box.position.y}`);
});

test('200 wild throws all come to rest on the floor, inside the walls', () => {
  for (let i = 0; i < 200; i++) {
    const [yard, box] = yardWith(wild());
    run(yard, 8);
    const r = reach(box), p = box.position;
    assert.ok(box.resting, `throw ${i} never stopped`);
    assert.ok(Math.abs(p.y - r.y) < 0.006, `throw ${i} floats or sinks ${p.y - r.y}`);
    assert.ok(p.x - r.x > -4.01 && p.x + r.x < 4.01 && p.z - r.z > -10.01 && p.z + r.z < 2.31, `throw ${i} left the yard`);
  }
});

test('hitting things never makes a box fly higher or faster than its throw allows', () => {
  for (let i = 0; i < 200; i++) {
    const [yard, box] = yardWith(wild()), { half: h, spin: s, velocity: v } = box;
    const flight = () => (v.x ** 2 + v.y ** 2 + v.z ** 2) / 2 + 14 * box.position.y; // for a weight of 1
    const [, b, c] = [h.x, h.y, h.z].sort((m, n) => m - n);
    const all = flight() + ((s.x ** 2 + s.y ** 2 + s.z ** 2) * (b * b + c * c)) / 6; // with the most its spin could give back
    run(yard, 6, 60, () => assert.ok(flight() < all * 1.01 + 0.05, `throw ${i}: ${flight()} from ${all}`));
  }
});

test('the floor and walls stop even a very fast box', () => {
  const [yard, box] = yardWith({ position: { x: 0, y: 1, z: 0 }, half: { x: 0.1, y: 0.02, z: 0.1 }, velocity: { x: 300, y: -300, z: 100 } });
  run(yard, 4, 60, () => assert.ok(box.position.y > -0.02 && box.position.x < 4.02 && box.position.z < 2.32));
});

test('30, 60, 120, and 144 frames a second agree while it flies', () => {
  const at = (hz) => { const [yard, box] = yardWith({ position: { x: 0, y: 0.3, z: 2 }, half: { x: 0.2, y: 0.12, z: 0.15 }, velocity: { x: 0.5, y: 5, z: -6 }, spin: { x: -8, y: 1, z: 1 }, airDrag: 0.1, spinDrag: 0.6 }); run(yard, 0.5, hz); return box.position; };
  const a = at(60);
  for (const hz of [30, 120, 144]) { const b = at(hz); assert.ok(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < 0.01, `${hz}`); }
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
  assert.equal(yard.boxes.size, 0);
});
