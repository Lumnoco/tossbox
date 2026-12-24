// The same throws in tossbox and in Rapier. One throw never matches exactly (tumbling is chaotic), so it compares the lot.
import RAPIER from '@dimforge/rapier3d-compat';
import { createYard } from '../tossbox.js';
{ const w = console.warn; console.warn = () => {}; await RAPIER.init(); console.warn = w; }
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646, mid = (n) => (rnd() - 0.5) * n;
const G = 14, HZ = 60, wall = { left: -4, right: 4, back: -10, front: 2.3 };
const sizes = [[0.2, 0.13, 0.12], [0.3, 0.05, 0.13], [0.17, 0.09, 0.12], [0.24, 0.08, 0.2], [0.35, 0.22, 0.15], [0.15, 0.004, 0.2]];
const throws = Array.from({ length: 300 }, (_, i) => {
  const p = 0.5 + rnd() * 3.5, [x, y, z] = sizes[i % sizes.length];
  return { position: { x: mid(2), y: 0.3, z: 1.5 }, half: { x, y, z }, airDrag: 0.1, spinDrag: 0.6, bounce: 0.25, velocity: { x: mid(5), y: Math.min(7.5, 2.4 + 1.3 * p), z: -Math.min(11, 3 + 2.1 * p) }, spin: { x: -6 - rnd() * 6, y: mid(6), z: mid(6) } };
});
function rapier(t) {
  const w = new RAPIER.World({ x: 0, y: -G, z: 0 }), f = w.createRigidBody(RAPIER.RigidBodyDesc.fixed());
  for (const [a, b, c, x, y, z] of [[40, 1, 40, 0, -1, 0], [1, 20, 40, -5, 0, 0], [1, 20, 40, 5, 0, 0], [40, 20, 1, 0, 0, -11], [40, 20, 1, 0, 0, 3.3]]) w.createCollider(RAPIER.ColliderDesc.cuboid(a, b, c).setTranslation(x, y, z).setFriction(0.9).setRestitution(0.2), f);
  const b = w.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(t.position.x, t.position.y, t.position.z).setLinvel(t.velocity.x, t.velocity.y, t.velocity.z).setAngvel(t.spin).setLinearDamping(t.airDrag).setAngularDamping(t.spinDrag).setCcdEnabled(true));
  w.createCollider(RAPIER.ColliderDesc.cuboid(t.half.x, t.half.y, t.half.z).setFriction(0.8).setRestitution(t.bounce), b); w.timestep = 1 / HZ;
  return run(() => { w.step(); return { p: b.translation(), v: b.linvel(), q: b.rotation() }; }, t, () => w.free());
}
function ours(t) {
  const y = createYard({ gravity: G }); y.walls(wall);
  const b = y.toss({ ...t, friction: 0.85, bounce: (t.bounce + 0.2) / 2 });
  return run(() => { y.step(1 / HZ); return { p: b.position, v: b.velocity, q: b.rotation }; }, t, () => {});
}
function run(step, t, end) {
  let last = 0, down = 0, hop = 0, landed = false, s;
  for (let i = 1; i <= HZ * 8; i++) {
    s = step();
    if (!landed && s.v.y > -1 && s.p.y < 1 && i > 12) { landed = true; down = -s.p.z; }
    if (landed) hop = Math.max(hop, s.p.y);
    if (Math.hypot(s.v.x, s.v.y, s.v.z) > 0.05) last = i / HZ;
  }
  const { x, y, z, w } = s.q, up = [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)];
  const low = Math.abs(up[0]) * t.half.x + Math.abs(up[1]) * t.half.y + Math.abs(up[2]) * t.half.z;
  const out = { 'at rest after (s)': last, 'ends at (z)': s.p.z, 'ends off to the side': Math.abs(s.p.x), 'highest after landing': hop, 'rolls on after landing': -s.p.z - down, 'floats or sinks (mm)': Math.abs(s.p.y - low) * 1000, 'lies flat on a side (%)': Math.max(...up.map(Math.abs)) > 0.995 ? 100 : 0, 'still moving at 8 s (%)': last > 7.9 ? 100 : 0 };
  end(); return out;
}
const go = (f) => { const a = performance.now(), r = throws.map(f); return [r, performance.now() - a]; };
const [a, ta] = go(ours), [b, tb] = go(rapier), mean = (r, k) => r.reduce((n, o) => n + o[k], 0) / r.length;
console.table(Object.fromEntries(Object.keys(a[0]).map((k) => [k, { tossbox: +mean(a, k).toFixed(2), rapier: +mean(b, k).toFixed(2) }])));
console.log(`${throws.length} throws of 8 s: tossbox ${Math.round(ta)} ms, Rapier ${Math.round(tb)} ms`);
