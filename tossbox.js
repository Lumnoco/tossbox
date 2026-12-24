/*! tossbox | MIT License | © 2026 Kevan Barsky | github.com/Lumnoco/tossbox */
// tossbox: throws things into a yard with a flat floor and four walls. They fly, tumble, bounce, slide, and come to rest.
// They don't hit each other. Units are up to you (metres and seconds work well); y is up and the floor is y = 0.

const STEP = 1 / 240; // seconds. Every step is this long, so a throw goes the same way at any frame rate
const ROUNDS = 10; // how often each step goes over the points that touch, so they agree
const SOFT = 0.5; // hits slower than this don't bounce, or a box would never stop trembling
const SLOP = 0.002; // how far a point may sink in before it is pushed out
const STILL = 0.06, STILL_SPIN = 0.12, STILL_FOR = 0.25; // this slow for this long, and it is at rest

const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a, b) => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
const copy = (to, from) => { to.x = from.x; to.y = from.y; to.z = from.z; };
const push = (a, b, k) => { a.x += b.x * k; a.y += b.y * k; a.z += b.z * k; };
const scale = (a, k) => { a.x *= k; a.y *= k; a.z *= k; };
const size = (a) => Math.hypot(a.x, a.y, a.z);

const xyz = ({ x, y, z }) => ({ x, y, z });
const turn = (q) => ({ ...xyz(q), w: q.w });

/** Sets `q` to `from` after `dt` seconds of `spin`. */
function spun(q, from, { x, y, z }, dt) {
  const h = dt / 2, { x: a, y: b, z: c, w } = from;
  q.x = a + h * (x * w + y * c - z * b);
  q.y = b + h * (y * w + z * a - x * c);
  q.z = c + h * (z * w + x * b - y * a);
  q.w = w - h * (x * a + y * b + z * c);
  const long = Math.hypot(q.x, q.y, q.z, q.w);
  scale(q, 1 / long);
  q.w /= long;
}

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

/** The spin a twist gives, or with `back` the twist behind a spin. Weight cancels out: nothing else can be moved. */
function eased(b, twist, back) {
  const { x, y, z } = b.half, t = turned(b.rotation, twist, -1), a = (y * y + z * z) / 3, c = (x * x + z * z) / 3, d = (x * x + y * y) / 3;
  if (back) { t.x *= a; t.y *= c; t.z *= d; } else { t.x /= a; t.y /= c; t.z /= d; }
  return turned(b.rotation, t);
}
/** What a unit push at `r` does to the spin. */
const spinFrom = (b, r, dir) => eased(b, cross(r, dir));

/** Every point that touches a side of the yard, or would before the step is over. */
function touching(b, sides) {
  const found = [];
  let all;
  for (const side of sides) {
    const n = side.normal, off = dot(n, b.position) - side.at;
    if (off > b.reach + (size(b.velocity) + size(b.spin) * b.reach) * STEP + SLOP) continue;
    all ??= b.points.map((p) => turned(b.rotation, p));
    for (const r of all) {
      const gap = off + dot(n, r), into = -dot(n, speedAt(b, r));
      if (gap > into * STEP + SLOP) continue;
      found.push({
        n, r, turn: spinFrom(b, r, n), ease: 0, press: 0, drag: { x: 0, y: 0, z: 0 },
        // The speed it should leave with: a bounce, or for a slow one, just enough to close the gap.
        leave: into > SOFT ? into * b.bounce : -Math.max(0, gap) / STEP,
      });
    }
  }
  for (const c of found) c.ease = 1 / (1 + dot(cross(c.turn, c.r), c.n));
  return found;
}

function solve(b, touches) {
  for (let round = 0; round < ROUNDS; round++) {
    for (const c of touches) {
      // Friction: against the way the point slides, and never more than the floor presses back.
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

/** One step. */
function move(b, sides, gravity) {
  b.velocity.y -= gravity * STEP;
  scale(b.velocity, 1 / (1 + STEP * b.airDrag));
  scale(b.spin, 1 / (1 + STEP * b.spinDrag));
  const touches = touching(b, sides);
  solve(b, touches);

  push(b.position, b.velocity, STEP);
  // Turning it keeps the twist, not the spin: that is what makes a spinning thing wobble and flip in the air.
  // It turns by the spin it has halfway. With the spin it starts with, it would spin faster and faster.
  const twist = eased(b, b.spin, true), q = b.rotation, start = turn(q);
  spun(q, start, b.spin, STEP / 2);
  spun(q, start, eased(b, twist), STEP);
  copy(b.spin, eased(b, twist));

  // Push out whatever still sank in.
  for (const { normal: n, at } of sides) {
    let deep = at - dot(n, b.position);
    if (deep < -b.reach) continue;
    const across = turned(q, n, -1);
    let least = Infinity;
    for (const p of b.points) least = Math.min(least, dot(across, p));
    deep -= least;
    if (deep > SLOP) push(b.position, n, (deep - SLOP) * 0.5);
  }

  b.calm = touches.length > 2 && size(b.velocity) < STILL && size(b.spin) < STILL_SPIN ? b.calm + STEP : 0;
  if (b.calm > STILL_FOR) {
    b.resting = true;
    scale(b.velocity, 0);
    scale(b.spin, 0);
  }
}

/** Where it shows between two steps: `k` 0 is the one before, 1 the latest. */
function show(thing, b, k) {
  const { was, wasTurned: a, rotation: q } = b, same = a.x * q.x + a.y * q.y + a.z * q.z + a.w * q.w < 0 ? -1 : 1;
  for (const i of ['x', 'y', 'z']) {
    thing.position[i] = was[i] + (b.position[i] - was[i]) * k;
    thing.rotation[i] = a[i] * same + (q[i] - a[i] * same) * k;
  }
  thing.rotation.w = a.w * same + (q.w - a.w * same) * k;
  const long = Math.hypot(thing.rotation.x, thing.rotation.y, thing.rotation.z, thing.rotation.w);
  scale(thing.rotation, 1 / long);
  thing.rotation.w /= long;
  thing.resting = b.resting;
}

/** The outermost few of many points, such as all of a model's: enough to land on. Give the result to `toss()` as `points`. */
export function outline(points, most = 40) {
  const kept = new Set(), look = (x, y, z) => {
    let best, far = -Infinity;
    for (const p of points) { const d = x * p.x + y * p.y + z * p.z; if (d > far) { far = d; best = p; } }
    if (best) kept.add(best);
  };
  // Its corners first, tilted a hair four ways so that a flat side keeps all four of its own, then evenly all round.
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) { look(x, y, z); look(x * 0.1, y, z * 0.1); }
  for (let i = 0; i < 400 && kept.size < most; i++) {
    // Two paces that never line up, so it looks everywhere.
    const y = 1 - (2 * ((i * 0.7548776662) % 1)), out = Math.sqrt(1 - y * y), a = i * 3.58041222;
    look(out * Math.cos(a), y, out * Math.sin(a));
  }
  return [...kept].map(xyz);
}

/** A yard with a floor at y = 0. Add walls with `walls()`. */
export function createYard({ gravity = 9.81 } = {}) {
  const floor = { normal: { x: 0, y: 1, z: 0 }, at: 0 };
  let sides = [floor], spare = 0;
  const bodies = new Map(); // what you see, and what is really going on
  return {
    /** Where the walls stand. Leave one out for no wall there. Wakes everything. */
    walls({ left, right, back, front } = {}) {
      sides = [floor];
      const add = (x, z, at) => { if (at !== undefined) sides.push({ normal: { x, y: 0, z }, at }); };
      add(1, 0, left);
      add(-1, 0, right === undefined ? undefined : -right);
      add(0, 1, back);
      add(0, -1, front === undefined ? undefined : -front);
      for (const [thing, b] of bodies) { thing.resting = b.resting = false; b.calm = 0; }
    },
    /** Throws something. Read its `position` and `rotation` after each `step()`. */
    toss({ position, rotation = { x: 0, y: 0, z: 0, w: 1 }, velocity = { x: 0, y: 0, z: 0 }, spin = { x: 0, y: 0, z: 0 }, half, points, bounce = 0.25, friction = 0.8, airDrag = 0, spinDrag = 0 }) {
      const own = points?.length ? points.map(xyz) : Array.from({ length: 8 }, (_, i) => ({ x: i & 1 ? half.x : -half.x, y: i & 2 ? half.y : -half.y, z: i & 4 ? half.z : -half.z }));
      const b = {
        position: xyz(position), rotation: turn(rotation), velocity: xyz(velocity), spin: xyz(spin), half: xyz(half), points: own, reach: Math.max(...own.map(size)),
        bounce, friction, airDrag, spinDrag, resting: false, calm: 0, was: xyz(position), wasTurned: turn(rotation),
      };
      const thing = { position: xyz(position), rotation: turn(rotation), velocity: b.velocity, spin: b.spin, resting: false };
      bodies.set(thing, b);
      return thing;
    },
    remove(thing) { bodies.delete(thing); },
    /** Moves everything on by `dt` seconds. */
    step(dt) {
      if (!(dt > 0)) return;
      spare += dt;
      const count = Math.floor(spare / STEP + 1e-6);
      spare = Math.max(0, spare - count * STEP);
      for (const [thing, b] of bodies) {
        for (let i = 0; i < count; i++) {
          copy(b.was, b.position);
          copy(b.wasTurned, b.rotation); b.wasTurned.w = b.rotation.w;
          if (!b.resting) move(b, sides, gravity);
        }
        show(thing, b, spare / STEP);
      }
    },
    /** Where it will be, every `every` seconds from now until it rests, or for `seconds`. Moves nothing. */
    lookAhead(thing, { seconds = 6, every = 0.05 } = {}) {
      const real = bodies.get(thing), path = [];
      if (!real) return path;
      const b = { ...real, position: xyz(real.position), rotation: turn(real.rotation), velocity: xyz(real.velocity), spin: xyz(real.spin) };
      const between = Math.max(1, Math.round(every / STEP)), last = Math.round(seconds / STEP);
      for (let i = 0; i <= last; i++) {
        if (i % between === 0 || b.resting || i === last) path.push({ time: i * STEP, position: xyz(b.position), speed: size(b.velocity) });
        if (b.resting) break;
        move(b, sides, gravity);
      }
      return path;
    },
  };
}
