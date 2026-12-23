import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { compileBellHeldGeometry, sampleBellHeldGeometry } from '../../tools/lib/bell-held-geometry.mjs';
import { compileBellMotion, sampleBellMotion } from '../../tools/lib/bell-mechanism-study.mjs';
import { compileBellAssembly, sampleBellAssembly } from '../../tools/lib/bell-assembly-study.mjs';

// Independent solid-point, length and unit oracles. No old auditor/replay is
// imported/executed. These tests do not assert a full sequence is collision-free.
const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const base = 'tasks/campaign-refactor/evidence/2026-12-01/';
const read = p => JSON.parse(fs.readFileSync(ROOT + p, 'utf8'));
const V4 = read(base + 'bell-held-strike-v4.json'), V2 = read(base + 'bell-mechanism-v2.json');
const V31 = read(base + 'bell-held-strike-v3-evidence/01-proposal.json');
const V32 = read(base + 'bell-held-strike-v3-evidence/02-proposal.json');
const S = 6144 / 1254, G = compileBellHeldGeometry(V4, V2), G31 = compileBellHeldGeometry(V31, V2), G32 = compileBellHeldGeometry(V32, V2);
const sample = (clip, t, o) => sampleBellHeldGeometry(G, clip, t, o);
const find = (items, id) => { const c = items.find(c => c.id === id); assert.ok(c, `missing ${id}`); return c; };
const near = (a, b, label = '', eps = 1e-8) => assert.ok(Number.isFinite(a) && Math.abs(a - b) <= eps, `${label} ${a} != ${b}`);
const xyz = p => [p.x, p.y, p.z];
const distance = (a, b) => Math.hypot(...a.map((v, i) => (v - b[i]) * (i < 2 ? S : 1)));
const inside = (p, b, margin = 0) => p.every((v, i) => v > b.min[i] + margin && v < b.max[i] - margin);
const contained = (p, b) => p.every((v, i) => v >= b.min[i] - 1e-10 && v <= b.max[i] + 1e-10);
const overlap = (a, b) => a.min.every((v, i) => v < b.max[i] && a.max[i] > b.min[i]);
const pointSegmentDistance = (p, a, b) => {
  const w = p.map((v, i) => (v - a[i]) * (i < 2 ? S : 1)), d = b.map((v, i) => (v - a[i]) * (i < 2 ? S : 1));
  const dd = d.reduce((s, v) => s + v * v, 0), t = dd ? Math.max(0, Math.min(1, w.reduce((s, v, i) => s + v * d[i], 0) / dd)) : 0;
  return Math.hypot(...w.map((v, i) => v - d[i] * t));
};
// Independent physical material membership; never use an exterior box as the
// bell shell. Only geometry analytic parameters are read from descriptors.
function material(c, p) {
  if (c.shape === 'box') return contained(p, c.bounds);
  if (c.shape === 'capsule') return pointSegmentDistance(p, c.from, c.to) <= c.radiusWorld;
  if (c.shape === 'sphere') return distance(p, xyz(c.center)) <= c.radiusWorld;
  const [z0, z1] = c.zWorld;
  if (p[2] < z0 || p[2] > z1) return false;
  const r = Math.hypot((p[0] - c.centerImage[0]) * S, (p[1] - c.centerImage[1]) * S);
  const radius = v => Array.isArray(v) ? v[0] + (v[1] - v[0]) * (p[2] - z0) / (z1 - z0) : v;
  return r >= radius(c.innerRadiusWorld) - 1e-9 && r <= radius(c.outerRadiusWorld) + 1e-9;
}
const change = (mutation, input = V4) => { const p = structuredClone(input); mutation(p); return p; };
const independentMotion = (p, t) => {
  const keys = p, k = Math.max(0, keys.findIndex((a, i) => i + 1 < keys.length && t < keys[i + 1].timeMs));
  const a = keys[k], b = keys[k + 1], u = Math.max(0, Math.min(1, (t - a.timeMs) / (b.timeMs - a.timeMs))), q = u * u * (3 - 2 * u);
  const angle = (a.angleDegrees + (b.angleDegrees - a.angleDegrees) * q) * Math.PI / 180;
  const slide = a.slideWorld + (b.slideWorld - a.slideWorld) * q, z = a.pivotHeightWorld + (b.pivotHeightWorld - a.pivotHeightWorld) * q;
  return { angle, pivot: [949, 634 - slide / S, z], head: [949 + 140 * Math.sin(angle) / S, 634 - slide / S, z - 140 * Math.cos(angle)] };
};

test('binds main v4 snapshot, counts, stable IDs, and immutable old input', () => {
  assert.equal(createHash('sha256').update(fs.readFileSync(ROOT + base + 'bell-held-strike-v4.json')).digest('hex'), '59fd750d6755a003ec065af573dfd643120b228f579fcaa9c7768d6feb6cde2c');
  const before = JSON.stringify([V4, V2]), s = sample('pre', 0);
  assert.deepEqual([s.components.length, s.staticComponents.length, s.supportComponents.length, s.fixedComponents.length, s.handles.length, s.bodies.length, s.arms.length], [108, 135, 72, 10, 2, 2, 6]);
  const ids = [...s.components, ...s.staticComponents, ...s.supportComponents, ...s.fixedComponents, ...s.handles, ...s.bodies, ...s.arms].map(c => c.id);
  assert.equal(new Set(ids).size, ids.length); assert.equal(JSON.stringify([V4, V2]), before);
  assert.throws(() => { G.fixedComponents[0].centerImage[0] = 0; });
});

test('shell stays hollow, crown is solid, and geometric bounds do not mean contact', () => {
  const lower = find(G.fixedComponents, 'bell-lower-band'), shoulder = find(G.fixedComponents, 'bell-shoulder'), crown = find(G.fixedComponents, 'bell-crown');
  const [x, y] = V4.bell.centerImage;
  assert.ok(contained([x, y, 300], lower.bounds)); assert.equal(material(lower, [x, y, 300]), false);
  assert.ok(material(lower, [x + 30 / S, y, 300])); assert.equal(material(lower, [x + 27 / S, y, 300]), false);
  assert.equal(material(lower, [x + 30 / S, y, 279]), false);
  assert.ok(material(shoulder, [x + 24 / S, y, 325])); assert.equal(material(shoulder, [x + 21 / S, y, 325]), false);
  assert.ok(material(crown, [x, y, 336]));
  assert.equal(lower.boundsMeaning, 'conservative-AABB-not-material');
});

test('fixed descriptors contain physical radial surfaces in mixed units', () => {
  for (const c of G.fixedComponents.filter(c => ['cylinder', 'hollow-cylinder', 'hollow-frustum'].includes(c.shape))) {
    for (const u of [0, .25, .5, .75, 1]) {
      const r = Array.isArray(c.outerRadiusWorld) ? c.outerRadiusWorld[0] * (1 - u) + c.outerRadiusWorld[1] * u : c.outerRadiusWorld;
      for (let i = 0; i < 32; i++) {
        const angle = i * Math.PI / 16, p = [c.centerImage[0] + r * Math.cos(angle) / S, c.centerImage[1] + r * Math.sin(angle) / S, c.zWorld[0] * (1 - u) + c.zWorld[1] * u];
        assert.ok(contained(p, c.bounds)); assert.ok(material(c, p));
      }
    }
  }
});

test('v4 feet are flat at240; legacy rounded feet retain their old intrusion', () => {
  for (const id of ['bell-yoke-west-post', 'bell-yoke-east-post', 'cradle-leg-west', 'cradle-leg-east']) {
    const current = find(G.fixedComponents, id), old = find(G31.fixedComponents, id);
    assert.equal(current.shape, 'cylinder'); assert.equal(current.bounds.min[2], 240);
    assert.equal(old.shape, 'capsule'); assert.ok(old.bounds.min[2] < 240);
  }
});

test('shallow cradle retains complete height/width, moves legs explicitly, never edits v3', () => {
  const c = find(G.fixedComponents, 'cradle-plate'), old = find(G31.fixedComponents, 'cradle-plate');
  assert.deepEqual(c.bounds.min.slice(0, 2), [961, 587]); assert.deepEqual(c.bounds.max.slice(0, 2), [967, 589]);
  near(c.bounds.min[2], 277.27326653810036); near(c.bounds.max[2], 281.27326653810036);
  assert.deepEqual(old.bounds.min.slice(0, 2), [961, 586]); assert.deepEqual(old.bounds.max.slice(0, 2), [967, 590]);
  for (const id of ['cradle-leg-west', 'cradle-leg-east']) assert.equal(find(G.fixedComponents, id).centerImage[1], 588);
});

test('permanent handles attach to same head in pre/core/post including impacts', () => {
  for (const [clip, t] of [['pre', 0], ['pre', 4200], ['core', 0], ['core', 6925], ['post', 8000], ['post', 8400], ['post', 11200]]) {
    const s = sample(clip, t), H = xyz(s.motion.head), a = s.motion.angleDegrees * Math.PI / 180;
    for (let i = 0; i < 2; i++) {
      const h = s.handles[i], y = i ? 8 : -8;
      assert.equal(h.id, `permanent-handle-${i}`); near(distance(h.from, h.to), 12);
      near(h.from[0], H[0] + 17 * Math.cos(a) / S); near(h.from[1], H[1] + y / S); near(h.from[2], H[2] + 17 * Math.sin(a));
      near(h.to[0], H[0] + 29 * Math.cos(a) / S); near(h.to[2], H[2] + 29 * Math.sin(a));
      near(distance(H, h.from), Math.hypot(17, 8)); assert.ok(distance(H, h.from) < 20, 'root is attached, not floating');
      near(h.grip.x, H[0] + 26 * Math.cos(a) / S); near(h.radiusWorld, 2);
    }
  }
});

test('full40/full44 plus248 body envelope; pressed plate stays above deck', () => {
  for (const press of [0, 2, 4]) {
    const s = sample('post', 8400, { playerRoot: [963, 590], beamPressWorld: press });
    for (const b of s.bodies) { near((b.bounds.max[0] - b.bounds.min[0]) * S, b.id.startsWith('npc') ? 40 : 44); near(b.bounds.min[2], 240); near(b.bounds.max[2], 336 - press); }
    const beam = find(s.supportComponents, 'low-beam-v4-support'); near(beam.bounds.min[2], 244 - press); near(beam.bounds.max[2], 248 - press);
    assert.ok(beam.bounds.min[2] >= 240); assert.equal(s.supportComponents.some(c => c.id === 'foot-beam-neutral-reference'), false);
  }
});

test('slope full-foot envelope, half and ground numeric heights never inferred from labels', () => {
  const s = sample('pre', 0), b = find(s.bodies, 'player-full44'), h = 22 / S;
  near(b.bounds.min[2], 240 * (652 - (646 + h)) / 44); near(b.bounds.max[2], 240 * (652 - (646 - h)) / 44 + 88);
  const g = sample('post', 0, { playerRoot: [975, 588], playerLayerId: 'ground' });
  assert.deepEqual(find(g.bodies, 'player-full44').supportEnvelopeWorld, [0, 0]); near(find(g.bodies, 'player-full44').bounds.max[2], 88);
});

test('inactive NPC preparation is not silently sampled; external roots stay external', () => {
  const s = sample('post', 0); assert.deepEqual(s.roots.npc, [975, 588]); assert.ok(s.diagnostics.some(s => s.includes('inactive')));
  const t = sample('post', 8400, { npcRoot: [979.05, 601.05], playerRoot: [940, 580], playerLayerId: 'half' });
  assert.deepEqual(t.roots.npc, [979.05, 601.05]); assert.equal(t.roots.npcSource, 'caller-explicit');
  assert.deepEqual(t.roots.player, [940, 580]); assert.ok(t.armDiagnostics.some(a => !a.reachable));
  assert.ok(t.arms.length < 6, 'unreachable arms are not stretched');
});

test('player preparation endpoints are continuous and no old NPC path is injected', () => {
  assert.deepEqual(sample('post', 0).roots.player, [963, 596]); assert.deepEqual(sample('post', 2400).roots.player, [936, 580]);
  const a = sample('post', 1200), b = sample('post', 1200.001); assert.ok(distance([...a.roots.player, 240], [...b.roots.player, 240]) < .001);
  assert.deepEqual(a.roots.npc, [975, 588]);
});

test('same impact overrides every moving bounds/line/head while original frame stays fixed', () => {
  const baseFrame = sample('post', 7600), s = sample('post', 8000);
  const D = 3.6 * S, expectedDisplacement = D / 2 - 3; // Hermite at u=.5: D*.5 - incoming(.8)/8.
  near(s.impact.displacementWorld, expectedDisplacement); const dy = -expectedDisplacement / S;
  for (let i = 0; i < s.components.length; i++) {
    const c = s.components[i], b = baseFrame.components[i]; assert.equal(c.id, b.id);
    for (const end of ['min', 'max']) for (let axis = 0; axis < 3; axis++) near(c.bounds[end][axis] - b.bounds[end][axis], axis === 1 ? dy : 0, c.id);
    for (let j = 0; j < (c.lines?.length ?? 0); j++) for (let k = 0; k < c.lines[j].length; k++) {
      near(c.lines[j][k].y - b.lines[j][k].y, dy); near(c.lines[j][k].z, b.lines[j][k].z);
    }
  }
  for (const key of ['pivot', 'head', 'ropeEnd']) near(s.motion[key].y - baseFrame.motion[key].y, dy);
  near(s.roots.npc[1], s.motion.head.y); near(s.motion.slideWorld - baseFrame.motion.slideWorld, expectedDisplacement);
  assert.deepEqual(s.staticComponents, baseFrame.staticComponents); assert.deepEqual(s.fixedComponents, baseFrame.fixedComponents);
});

test('impact reaches finite bell surface with30 incoming/-7.5 outgoing; no penetration inferred from bounds', () => {
  const s = sample('post', 8400), H = xyz(s.motion.head), [x, y] = V4.bell.centerImage;
  near(s.motion.head.y, 584.4); near((H[1] - y) * S, 52); near(H[0], x); near(H[2], 309.27326653810036);
  near(s.impact.velocityWorldPerSecond, -7.5);
  const prev = sample('post', 8399.999); near(prev.impact.velocityWorldPerSecond, 30, 'incoming limit', .0001);
  near(s.roots.npc[1], H[1]); near(s.handles[0].grip.y - baseGripY(0), -3.6);
  const head = find(s.components, 'head'), wall = find(s.fixedComponents, 'bell-lower-band');
  const contactPoint = [H[0], H[1] - head.radiusWorld / S, H[2]];
  near(distance(H, contactPoint), 20); assert.ok(material(wall, contactPoint), 'sphere tangent lies on real bell material');
  near((contactPoint[1] - y) * S, 32, 'outer wall radius');
  near(head.bounds.min[1], wall.bounds.max[1], 'bounding faces touch; strict volume overlap is not required');
  assert.equal(s.impact.physicalImpactVerified, false);
  function baseGripY(i) { return sample('post', 7600).handles[i].grip.y; }
});

test('9200..9400 returned hold suppresses old rebound drift for whole carrier and root', () => {
  for (const t of [9200, 9250, 9300, 9399.9, 9400]) {
    const s = sample('post', t); near(s.motion.pivot.y, 588); near(s.motion.head.y, 588); near(s.motion.pivot.z, 428); near(s.impact.displacementWorld, 0);
    near(s.roots.npc[1], 588); assert.equal(s.impact.phase, 'complete');
  }
  const before = sample('post', 9399.999), after = sample('post', 9400.001);
  near(before.motion.head.z, after.motion.head.z, 'lowering continuity', 1e-8);
});

test('finite arms preserve24+24 bones and root-relative shoulders while following', () => {
  for (const t of [5800, 7600, 8000, 8400, 8800, 9200]) {
    const s = sample('post', t); assert.ok(s.armDiagnostics.every(d => d.reachable));
    for (let i = 0; i < 2; i++) {
      const upper = find(s.arms, `upper-arm-${i}`), lower = find(s.arms, `forearm-${i}`);
      near(distance(upper.from, upper.to), 24); near(distance(lower.from, lower.to), 24); assert.deepEqual(upper.to, lower.from);
      near(upper.from[1], s.roots.npc[1] + (i ? 12 : -12) / S); near(upper.from[2], 308);
      near(distance(lower.to, xyz(s.handles[i].grip)), 0);
    }
  }
});

test('join exact old t0/13300; whole old core remains untouched apart from separate persistent props', () => {
  const raw = compileBellMotion(V2.motion), a = compileBellAssembly(V2, raw);
  for (const t of [0, 700, 1900, 2275, 6925, 9300, 13300]) {
    const s = sample('core', t), original = sampleBellAssembly(a, t); assert.deepEqual(s.components, original.components); assert.deepEqual(s.motion, original.motion);
  }
  for (const key of ['head', 'pivot', 'ropeEnd']) {
    assert.deepEqual(sample('pre', 5700).motion[key], sampleBellMotion(raw, 0)[key]);
    assert.deepEqual(sample('post', 0).motion[key], sampleBellMotion(raw, 13300)[key]);
  }
});

test('v3 RED1 independently reconstructs exact side-brace centerline inside original NPC40', () => {
  const s = sampleBellHeldGeometry(G31, 'post', 8400), q = independentMotion(V31.clips.post.keyframes, 8400);
  const point = [q.pivot[0] + 27, q.pivot[1] + 5.4, 320];
  assert.deepEqual(point, [976, 589.8, 320]); assert.ok(inside(point, find(s.bodies, 'npc-full40').bounds));
  const brace = find(s.components, 'guide-side-brace-1'); near(pointSegmentDistance(point, ...brace.lines[0].map(xyz)), 0);
});

test('v3 RED2 independent annular-solid point lies strictly inside old depth4 cradle', () => {
  const s = sampleBellHeldGeometry(G31, 'post', 8400), q = independentMotion(V31.clips.post.keyframes, 8400), phi = 24 * Math.PI / 180;
  const point = [q.pivot[0] + 161 * Math.sin(phi) / S, q.pivot[1] + 5.4, q.pivot[2] - 161 * Math.cos(phi)];
  assert.ok(161 > 159 && 161 < 163); assert.ok(inside(point, find(s.fixedComponents, 'cradle-plate').bounds));
});

test('v3 RED3 rope and west-bell crossbar centerlines intersect, finite radii5.5', () => {
  const s = sampleBellHeldGeometry(G32, 'pre', 0), theta = 32 * Math.PI / 180, r = 66 / Math.cos(theta);
  const point = [949 + r * Math.sin(theta) / S, 588, 354]; assert.ok(r > 0 && r < 120);
  const rope = find(s.components, 'rope'), crossbar = find(s.fixedComponents, 'bell-yoke-crossbar');
  near(pointSegmentDistance(point, ...rope.lines[0].map(xyz)), 0); near(pointSegmentDistance(point, crossbar.from, crossbar.to), 0);
  near(rope.radiusWorld + crossbar.radiusWorld, 5.5); assert.ok(material(crossbar, point));
});

test('v3 RED4 independently evaluated guide point lies inside actual west bell wall', () => {
  const s = sampleBellHeldGeometry(G32, 'pre', 1550), u = 450 / 1400, z = 420 + 140 * u * u * (3 - 2 * u) - 171;
  const point = [949, 593.4, z], radial = Math.hypot((949 - V32.bell.centerImage[0]) * S, (593.4 - V32.bell.centerImage[1]) * S);
  assert.ok(radial > 28 && radial < 32); assert.ok(z > 280 && z < 316); assert.ok(material(find(s.fixedComponents, 'bell-lower-band'), point));
});

test('v4 four corresponding witnesses no longer penetrate; no whole-path clearance claim', () => {
  const contact = sample('post', 8400), brace = find(contact.components, 'guide-side-brace-1'), body = find(contact.bodies, 'npc-full40');
  assert.equal(overlap(brace.bounds, body.bounds), false); near((brace.bounds.min[1] - body.bounds.max[1]) * S, 4.457416267942587, 'full-body brace gap');
  const plate = find(contact.fixedComponents, 'cradle-plate'), guideYMin = (584.4 + 5.4) - 2 / S;
  assert.ok(guideYMin > plate.bounds.max[1]); near((guideYMin - plate.bounds.max[1]) * S, 1.91961722488038, 'finite-thickness cradle gap');
  const pre = sample('pre', 0), rope = find(pre.components, 'rope'), yoke = find(pre.fixedComponents, 'bell-yoke-crossbar');
  assert.ok(rope.bounds.min[1] > yoke.bounds.max[1]);
  const point = [949, 593.4, 420 + 140 * (450 / 1400) ** 2 * (3 - 2 * 450 / 1400) - 171];
  assert.equal(material(find(pre.fixedComponents, 'bell-lower-band'), point), false);
  assert.equal(contact.continuousClearanceVerified, false);
});

test('snapshot scan guide vs cradle is positive gap, and following body gap stays fixed for chosen send', () => {
  for (let t = 7600; t <= 9400; t += 20) {
    const s = sample('post', t), plate = find(s.fixedComponents, 'cradle-plate'), npc = find(s.bodies, 'npc-full40'), brace = find(s.components, 'guide-side-brace-1');
    assert.ok(brace.bounds.min[1] > npc.bounds.max[1]);
    for (const c of s.components.filter(c => c.shape === 'arc-cell-bound')) assert.ok(c.bounds.min[1] > plate.bounds.max[1]);
  }
});

test('clamps finite sample times; rejects malformed dimensions, unsupported shape and invalid overrides', () => {
  assert.deepEqual(sample('post', -1).motion, sample('post', 0).motion); assert.deepEqual(sample('post', 99999).motion, sample('post', 11200).motion);
  for (const fn of [p => { p.bell.lowerBand.innerRadiusWorld = 33; }, p => { p.bell.yoke.posts[0].shape = 'invented'; },
    p => { p.actors.npc.fullFootWorld = 38; }, p => { p.actors.player.halfWorld = 20; }, p => { p.handles.rods.radiusWorld = -1; },
    p => { p.supportOverride.neutralTopWorld = NaN; }, p => { p.clips.post.impactOverride.contactMs++; },
    p => { p.clips.post.followingRoot.fullFootWorld = 36; }, p => { p.clips.pre.handPhases[1].fromMs++; }]) {
    assert.throws(() => compileBellHeldGeometry(change(fn), V2));
  }
  const hostile = structuredClone(V4); Object.defineProperty(hostile, 'trap', { enumerable: true, get() { throw Error('executed getter'); } });
  assert.throws(() => compileBellHeldGeometry(hostile, V2), /no accessors/);
  assert.throws(() => sample('pre', Infinity)); assert.throws(() => sample('absent', 0));
  assert.throws(() => sample('post', 0, { beamPressWorld: 4.1 })); assert.throws(() => sample('post', 0, { npcRoot: [NaN, 0] }));
  assert.throws(() => sample('post', 0, { playerLayerId: 'height-label-immunity' }));
  assert.throws(() => sampleBellHeldGeometry({}, 'pre', 0));
});

test('formula strings are inert; no implicit approval or JSON code execution', () => {
  const p = change(p => { p.integration.sampler = 'throw new Error("MUST NEVER RUN")'; p.handles.tangentFormula = 'globalThis.__geometryInjected = true'; });
  const g = compileBellHeldGeometry(p, V2), s = sampleBellHeldGeometry(g, 'post', 8400);
  assert.equal(globalThis.__geometryInjected, undefined); assert.equal(s.productionApproved, false); assert.equal(s.physicsVerified, false);
  assert.equal(g.poseApproved, false); assert.equal(s.continuousClearanceVerified, false);
  assert.equal(g.sourceBinding.rawByteHashVerification, 'required-at-caller-not-performed-here');
  assert.ok(g.limits.some(s => s.includes('17/15') && s.includes('pending')));
});
