/*! tossbox | MIT License | © 2026 Kevan Barsky | github.com/Lumnoco/tossbox */
// tossbox: throws boxes into a yard with a flat floor and four walls. They fly, tumble, bounce, slide, and come to rest.
// Boxes don't hit each other. Units are up to you (metres and seconds work well); y is up and the floor is y = 0.

const LONGEST = 1 / 240; // seconds in one step, at most
const ROUNDS = 10; // how often each step goes over the corners that touch, so they agree with each other
const SOFT = 0.5; // hits slower than this don't bounce, or a box would never stop trembling
const SLOP = 0.002; // how far a corner may sink in before it is pushed out
const STILL = 0.06, STILL_SPIN = 0.12, STILL_FOR = 0.25; // this slow for this long, and it is at rest

const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a, b) => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
const push = (a, b, k) => { a.x += b.x * k; a.y += b.y * k; a.z += b.z * k; };
const scale = (a, k) => { a.x *= k; a.y *= k; a.z *= k; };
const size = (a) => Math.hypot(a.x, a.y, a.z);

/** Turns `v` by the quaternion `q`, or back again with `way` -1. */
function turned(q, v, way = 1) {
  const u = { x: q.x * way, y: q.y * way, z: q.z * way }, t = cross(u, v);
  scale(t, 2);
  const s = cross(u, t);
  return { x: v.x + q.w * t.x + s.x, y: v.y + q.w * t.y + s.y, z: v.z + q.w * t.z + s.z };
}

/** How fast the point `r` (from the middle of the box) moves. */
function speedAt(b, r) {
  const s = cross(b.spin, r);
  push(s, b.velocity, 1);
  return s;
}

/** What a unit push at `r` does to the spin. A box's weight cancels out here, since nothing else can be moved. */
function spinFrom(b, r, dir) {
  const { x, y, z } = b.half, t = turned(b.rotation, cross(r, dir), -1);
  t.x *= 3 / (y * y + z * z);
  t.y *= 3 / (x * x + z * z);
  t.z *= 3 / (x * x + y * y);
  return turned(b.rotation, t);
}

/** Every corner that touches a side of the yard, or would before the step is over. */
function touching(b, sides, dt) {
  const found = [], { half } = b, reach = size(half);
  for (const side of sides) {
    const n = side.normal, off = dot(n, b.position) - side.at;
    if (off > reach + size(b.velocity) * dt + size(b.spin) * reach * dt) continue;
    for (let i = 0; i < 8; i++) {
      const r = turned(b.rotation, { x: i & 1 ? half.x : -half.x, y: i & 2 ? half.y : -half.y, z: i & 4 ? half.z : -half.z });
      const gap = off + dot(n, r), into = -dot(n, speedAt(b, r));
      if (gap > into * dt + SLOP) continue;
      found.push({
        n, r, turn: spinFrom(b, r, n), ease: 0, press: 0, drag: { x: 0, y: 0, z: 0 },
        // The speed it should leave with: a bounce, or for a slow one, just enough to close the gap.
        leave: into > SOFT ? into * b.bounce : -Math.max(0, gap) / dt,
      });
    }
  }
  for (const c of found) c.ease = 1 / (1 + dot(cross(c.turn, c.r), c.n));
  return found;
}

function solve(b, touches) {
  for (let round = 0; round < ROUNDS; round++) {
    for (const c of touches) {
      // Friction: against the way the corner slides, and never more than the floor presses back.
      const slide = speedAt(b, c.r);
      push(slide, c.n, -dot(slide, c.n));
      const fast = size(slide);
      if (fast > 1e-6 && c.press > 0) {
        const way = { x: slide.x / fast, y: slide.y / fast, z: slide.z / fast };
        const want = fast / (1 + dot(cross(spinFrom(b, c.r, way), c.r), way));
        const was = { ...c.drag };
        push(c.drag, way, -want);
        const most = b.friction * c.press, now = size(c.drag);
        if (now > most) scale(c.drag, most / now);
        const more = { x: c.drag.x - was.x, y: c.drag.y - was.y, z: c.drag.z - was.z };
        push(b.velocity, more, 1);
        push(b.spin, spinFrom(b, c.r, more), 1);
      }
      // The floor only ever presses, never pulls.
      const was = c.press;
      c.press = Math.max(0, was + (c.leave - dot(speedAt(b, c.r), c.n)) * c.ease);
      push(b.velocity, c.n, c.press - was);
      push(b.spin, c.turn, c.press - was);
    }
  }
}

function move(b, sides, gravity, dt) {
  b.velocity.y -= gravity * dt;
  scale(b.velocity, 1 / (1 + dt * b.airDrag));
  scale(b.spin, 1 / (1 + dt * b.spinDrag));
  const touches = touching(b, sides, dt);
  solve(b, touches);

  push(b.position, b.velocity, dt);
  const q = b.rotation, { x, y, z } = b.spin, h = dt / 2;
  const next = { x: q.x + h * (x * q.w + y * q.z - z * q.y), y: q.y + h * (y * q.w + z * q.x - x * q.z), z: q.z + h * (z * q.w + x * q.y - y * q.x), w: q.w - h * (x * q.x + y * q.y + z * q.z) };
  const long = Math.hypot(next.x, next.y, next.z, next.w);
  q.x = next.x / long; q.y = next.y / long; q.z = next.z / long; q.w = next.w / long;

  // Push out whatever still sank in.
  for (const { normal: n, at } of sides) {
    const across = turned(q, n, -1);
    const deep = at - dot(n, b.position) + Math.abs(across.x) * b.half.x + Math.abs(across.y) * b.half.y + Math.abs(across.z) * b.half.z;
    if (deep > SLOP) push(b.position, n, (deep - SLOP) * 0.5);
  }

  const calm = touches.length > 2 && size(b.velocity) < STILL && size(b.spin) < STILL_SPIN;
  b.calm = calm ? b.calm + dt : 0;
  if (b.calm > STILL_FOR) {
    b.resting = true;
    scale(b.velocity, 0);
    scale(b.spin, 0);
  }
}

/** A yard with a floor at y = 0. Add walls with `walls()`. */
export function createYard({ gravity = 9.81 } = {}) {
  const floor = { normal: { x: 0, y: 1, z: 0 }, at: 0 };
  let sides = [floor];
  const boxes = new Set();
  return {
    boxes,
    /** Where the walls stand. Leave one out for no wall there. Wakes every box. */
    walls({ left, right, back, front } = {}) {
      sides = [floor];
      const add = (x, z, at) => { if (at !== undefined) sides.push({ normal: { x, y: 0, z }, at }); };
      add(1, 0, left);
      add(-1, 0, right === undefined ? undefined : -right);
      add(0, 1, back);
      add(0, -1, front === undefined ? undefined : -front);
      for (const b of boxes) { b.resting = false; b.calm = 0; }
    },
    /** Throws a box. Read its `position` and `rotation` after each `step()`. */
    toss({ position, rotation = { x: 0, y: 0, z: 0, w: 1 }, velocity = { x: 0, y: 0, z: 0 }, spin = { x: 0, y: 0, z: 0 }, half, bounce = 0.25, friction = 0.8, airDrag = 0, spinDrag = 0 }) {
      const xyz = ({ x, y, z }) => ({ x, y, z });
      const box = { position: xyz(position), rotation: { ...xyz(rotation), w: rotation.w }, velocity: xyz(velocity), spin: xyz(spin), half: xyz(half), bounce, friction, airDrag, spinDrag, resting: false, calm: 0 };
      boxes.add(box);
      return box;
    },
    remove(box) { boxes.delete(box); },
    /** Moves everything on by `dt` seconds, in steps short enough that the frame rate doesn't change a throw much. */
    step(dt) {
      if (!(dt > 0)) return;
      const count = Math.ceil(dt / LONGEST - 1e-6);
      for (const b of boxes) for (let i = 0; i < count && !b.resting; i++) move(b, sides, gravity, dt / count);
    },
  };
}
