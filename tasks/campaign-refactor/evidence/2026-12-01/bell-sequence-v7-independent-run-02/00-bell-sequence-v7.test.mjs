import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { compileBellCharacterProfile } from '../../tools/lib/bell-character-profile.mjs';
import { compileBellDirectRelease, sampleBellDirectRelease } from '../../tools/lib/bell-direct-release.mjs';
import { compileBellSequenceV7, sampleBellSequenceV7 } from '../../tools/lib/bell-sequence-v7.mjs';

// Independent finite-geometry counterexample search; sampled clearance is not
// continuous collision certification, player anatomy, load or game approval.
const ROOT = fileURLToPath(new URL('../../', import.meta.url)), DIR = 'tasks/campaign-refactor/evidence/2026-12-01/';
const read = p => JSON.parse(fs.readFileSync(ROOT + p));
const sha = p => createHash('sha256').update(fs.readFileSync(ROOT + p)).digest('hex');
const plan = read(DIR + 'bell-sequence-v7.json'), base = read(DIR + 'direct-release-v6.json');
const rawProfile = read(DIR + 'bell-character-profile-v6.json'), profile = compileBellCharacterProfile(rawProfile);
const study = compileBellSequenceV7(plan, profile, base), S = plan.worldPerImage, E = 1e-7;
const old = sampleBellDirectRelease(compileBellDirectRelease(base, profile), 0);
const times = [...new Set([0, ...plan.motion.keyframes.map(k => k.timeMs), ...plan.plate.pressureKeys.map(k => k.timeMs),
  ...plan.player.route.map(k => k.timeMs), ...plan.phases.flatMap(k => [k.fromMs, k.toMs]),
  ...Array.from({ length: Math.ceil(study.durationMs / 20) + 1 }, (_, i) => Math.min(i * 20, study.durationMs))])].sort((a, b) => a - b);
const frames = times.map(t => sampleBellSequenceV7(study, t));
const sample = t => sampleBellSequenceV7(study, t);
const xyz = p => Array.isArray(p) ? p : [p.x, p.y, p.z];
const W = p => { p = xyz(p); return [p[0] * S, p[1] * S, p[2]]; };
const add = (a, b) => a.map((v, i) => v + b[i]), sub = (a, b) => a.map((v, i) => v - b[i]);
const mul = (a, n) => a.map(v => v * n), dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
const len = a => Math.hypot(...a), distance = (a, b) => len(sub(W(a), W(b)));
const near = (a, b, label, eps = E) => assert.ok(Number.isFinite(a) && Math.abs(a - b) <= eps, `${label}: ${a} != ${b}`);
const clamp = v => Math.max(0, Math.min(1, v));
const line = c => c.from ? [W(c.from), W(c.to)] : c.lines?.[0]?.map(W);
const worldBox = b => ({ min: W(b.min), max: W(b.max) });
const pointBox = (p, b) => Math.hypot(...p.map((v, i) => Math.max(0, b.min[i] - v, v - b.max[i])));
function pointSegment(p, a, b) {
  const d = sub(b, a), dd = dot(d, d), u = dd ? clamp(dot(sub(p, a), d) / dd) : 0;
  const point = add(a, mul(d, u)); return { distance: len(sub(p, point)), point };
}
// Exact distance of two finite line segments by the constrained parameter
// square: four edges and, if present, its interior stationary point.
function segments(a, b, c, d) {
  const u = sub(b, a), v = sub(d, c), w = sub(a, c);
  const A = dot(u, u), B = dot(u, v), C = dot(v, v), D = dot(u, w), F = dot(v, w);
  if (A < 1e-20) { const n = pointSegment(a, c, d); return { distance: n.distance, left: a, right: n.point }; }
  if (C < 1e-20) { const n = pointSegment(c, a, b); return { distance: n.distance, left: n.point, right: c }; }
  const pairs = [[0, clamp(F / C)], [1, clamp((B + F) / C)], [clamp(-D / A), 0], [clamp((B - D) / A), 1]];
  const determinant = A * C - B * B;
  if (determinant > 1e-12) {
    const s = (B * F - C * D) / determinant, t = (A * F - B * D) / determinant;
    if (s >= 0 && s <= 1 && t >= 0 && t <= 1) pairs.push([s, t]);
  }
  return pairs.map(([s, t]) => { const left = add(a, mul(u, s)), right = add(c, mul(v, t));
    return { left, right, distance: len(sub(left, right)) }; }).sort((a, b) => a.distance - b.distance)[0];
}
// Segment-box squared distance is quadratic between its slab crossings.
function segmentBox(a, b, box) {
  const d = sub(b, a), cuts = [0, 1];
  for (let i = 0; i < 3; i++) if (d[i]) for (const wall of [box.min[i], box.max[i]]) {
    const u = (wall - a[i]) / d[i]; if (u > 0 && u < 1) cuts.push(u);
  }
  cuts.sort((a, b) => a - b); let best = { distance: Infinity };
  for (let j = 1; j < cuts.length; j++) {
    const lo = cuts[j - 1], hi = cuts[j], middle = add(a, mul(d, (lo + hi) / 2));
    let q = 0, l = 0;
    for (let i = 0; i < 3; i++) {
      const wall = middle[i] < box.min[i] ? box.min[i] : middle[i] > box.max[i] ? box.max[i] : null;
      if (wall !== null) { q += d[i] ** 2; l += d[i] * (a[i] - wall); }
    }
    for (const u of [lo, hi, ...(q ? [Math.max(lo, Math.min(hi, -l / q))] : [])]) {
      const point = add(a, mul(d, u)), distance = pointBox(point, box);
      if (distance < best.distance) best = { distance, point };
    }
  }
  return best;
}
const intersect = (a, b) => ({ min: a.min.map((v, i) => Math.max(v, b.min[i])), max: a.max.map((v, i) => Math.min(v, b.max[i])) });
const positive = b => b.min.every((v, i) => b.max[i] > v + E);
const finite = v => { if (typeof v === 'number') assert.ok(Number.isFinite(v));
  else if (v && typeof v === 'object') for (const item of Object.values(v)) finite(item); };
const noFailures = (errors, message) => assert.equal(errors.length, 0, `${message}: ${JSON.stringify(errors.slice(0, 6))}; count=${errors.length}`);

test('v7 binds the frozen v6 body/base and stays an unapproved scripted candidate', () => {
  for (const b of [plan.profileSource, plan.baseSource, ...plan.sourceBindings]) assert.equal(sha(b.path), b.sha256, b.path);
  for (const f of frames) {
    assert.equal(f.productionApproved, false); assert.equal(f.physicsVerified, false); assert.equal(f.poseApproved, false);
    assert.equal(f.userReview, 'pending'); assert.equal(f.slot.noV5CertificateTransfer, true);
    assert.equal(f.slot.playerHandPoseApproved, false); assert.equal(f.player.scriptedOnly, true);
  }
});

test('all actual bones retain one v6 profile; feet track plate while the pelvis remains seated', () => {
  for (const f of frames) {
    finite(f); assert.equal(f.character.targetsReachable, true, JSON.stringify(f.character.diagnostics));
    for (const l of f.character.limbs) {
      const desired = l.id.startsWith('arm') ? [20, 18] : [24, 32];
      near(distance(l.start, l.middle), desired[0], `${f.timeMs} ${l.id} proximal`);
      near(distance(l.middle, l.end), desired[1], `${f.timeMs} ${l.id} distal`);
    }
    near(distance(f.character.joints.pelvis, old.character.joints.pelvis), 0, 'same seated pelvis');
    for (const foot of f.character.feet) {
      near(Math.min(...foot.vertices.map(p => p[2])), f.plate.topZWorld, 'whole sole rests on plate');
      for (const p of foot.vertices) for (const i of [0, 1]) assert.ok(p[i] >= f.plate.bounds.min[i] - E && p[i] <= f.plate.bounds.max[i] + E);
    }
    assert.equal(f.supportDiagnostics.seat.geometricContact, true);
    assert.ok(f.supportDiagnostics.feet.every(x => x.geometricContact && !x.loadApproved));
    near((f.character.movementEnvelope.max[0] - f.character.movementEnvelope.min[0]) * S, 40, 'NPC full40');
  }
});

test('every boundary preserves actual joints, same mechanism endpoints, plate and sheath position', () => {
  const cuts = [...new Set([...plan.phases.flatMap(p => [p.fromMs, p.toMs]), ...plan.plate.pressureKeys.map(k => k.timeMs),
    ...plan.motion.keyframes.map(k => k.timeMs), ...plan.player.route.map(k => k.timeMs)])];
  for (const t of cuts) {
    const a = sample(t - 1e-4), b = sample(t + 1e-4);
    for (const k of Object.keys(a.character.joints)) assert.ok(distance(a.character.joints[k], b.character.joints[k]) < .01, `${t} ${k}`);
    for (const group of ['components', 'supportComponents', 'staticComponents']) {
      assert.deepEqual(a[group].map(c => c.id), b[group].map(c => c.id));
      for (let i = 0; i < a[group].length; i++) {
        const l = a[group][i], r = b[group][i];
        for (const e of ['min', 'max']) assert.ok(distance(l.bounds[e], r.bounds[e]) < .01, `${t} ${l.id}`);
        for (let j = 0; j < (l.lines?.length ?? 0); j++) for (let k = 0; k < l.lines[j].length; k++) assert.ok(distance(l.lines[j][k], r.lines[j][k]) < .01);
      }
    }
    assert.ok(distance(a.player.position, b.player.position) < .01);
  }
});

test('held same head releases directly, return is faster and the third swing is lower at a shared angle', () => {
  near(distance(sample(0).motion.head, old.motion.head), 0, 'same v6 lap head');
  near(distance(sample(0).motion.head, sample(800).motion.head), 0, 'no pre-release staging');
  assert.ok(distance(sample(820).motion.head, sample(800).motion.head) > 0);
  for (const f of frames) {
    near(distance(f.motion.head, f.motion.pivot), 140, 'fixed rope center length');
    const a = f.motion.angleDegrees * Math.PI / 180;
    near(f.motion.head.x, 949, 'YZ head X'); near(f.motion.head.y, 607 + 140 * Math.sin(a) / S, 'head Y');
    near(f.motion.head.z, f.motion.pivot.z - 140 * Math.cos(a), 'head Z');
    near(f.motion.slideWorld, 0, 'no hidden translation');
    near(f.motion.pivot.z, f.plate.camPivotZWorld, 'actual pressure and suspension agree');
  }
  // A smoothstep angle's derivative peaks halfway through each interval.
  const peak = (a, b) => 1.5 * Math.abs(sample(b).motion.angleDegrees - sample(a).motion.angleDegrees) / ((b - a) / 1000);
  near(peak(800, 2400), 60, 'first peak'); near(peak(2400, 3200), 97.5, 'fast return peak');
  near(sample(3500).motion.pivot.z, 408, 'third lowered pivot');
  for (const f of frames.filter(f => f.timeMs >= 3500 && f.timeMs <= 4700)) {
    const sameAngleHigh = 420 - 140 * Math.cos(f.motion.angleDegrees * Math.PI / 180);
    near(sameAngleHigh - f.motion.head.z, 12, 'third lower at same angle');
  }
});

test('complete v6 inventory survives explicit guide and receiver redesign; rigid sheath is additive', () => {
  for (const f of frames) {
    assert.deepEqual(f.components.map(c => c.id).sort(), [...old.components.map(c => c.id), plan.slot.sheath.id].sort());
    assert.deepEqual(f.staticComponents.map(c => c.id).sort(), [...old.staticComponents.map(c => c.id), plan.slot.rest.id].sort());
    assert.deepEqual(f.supportComponents.map(c => c.id).sort(), old.supportComponents.map(c => c.id).sort());
    for (const c of old.staticComponents.filter(c => c.id !== plan.slot.receiverId)) assert.deepEqual(f.staticComponents.find(x => x.id === c.id), c);
    near(distance(f.slot.sheath.from, f.slot.sheath.to), 44, 'whole sheath length');
    near(f.slot.sheath.radiusWorld, 1, 'whole sheath radius');
    near(f.plate.topZWorld - f.plate.bottomZWorld, 4, 'whole plate thickness');
    assert.ok(f.plate.bottomZWorld >= 240 - E, 'plate never enters original deck');
  }
});

test('finite NPC and all ordinary moving capsules have no forbidden solid intersections at checked poses', () => {
  const errors = [];
  for (const f of frames) {
    const npc = f.character.components.filter(c => ['capsule', 'sphere'].includes(c.shape));
    const moving = f.components.filter(c => ['capsule', 'capsule-bound'].includes(c.shape));
    for (const c of npc) {
      const gap = pointSegment(W(f.motion.head), ...line(c)).distance - 20 - c.radiusWorld;
      if (gap < -1e-6) errors.push({ t: f.timeMs, body: c.id, part: 'head', gap });
      for (const m of moving) {
        const n = segments(...line(c), ...line(m)), gap = n.distance - c.radiusWorld - m.radiusWorld;
        if (gap >= -1e-6) continue;
        const witness = add(n.left, mul(sub(n.right, n.left), c.radiusWorld / (c.radiusWorld + m.radiusWorld)));
        const side = /^(hand|forearm)-([01])$/.exec(c.id)?.[2];
        // Only classify this witness near its own grip; no whole-intersection
        // containment proof or broad forearm exemption is inferred.
        if (side !== undefined && m.id === `permanent-handle-${side}` && len(sub(witness, W(m.grip))) <= 6 + E) continue;
        errors.push({ t: f.timeMs, body: c.id, part: m.id, gap, witnessWorld: witness });
      }
    }
  }
  noFailures(errors, 'finite sphere/capsule penetration witnesses');
});

test('NPC/head/moving capsules clear exact static/support boxes without treating drilled outer boxes as solid', () => {
  const errors = [];
  for (const f of frames) {
    const boxes = [...f.staticComponents, ...f.supportComponents].filter(c => c.shape === 'box');
    const parts = [...f.character.components, ...f.components].filter(c => ['capsule', 'capsule-bound', 'sphere'].includes(c.shape) && line(c));
    for (const b of boxes) {
      const gap = pointBox(W(f.motion.head), worldBox(b.bounds)) - 20;
      if (gap < -1e-6) errors.push({ t: f.timeMs, part: 'head', obstacle: b.id, gap });
      for (const c of parts) {
        const n = segmentBox(...line(c), worldBox(b.bounds)), gap = n.distance - c.radiusWorld;
        if (gap < -1e-6) errors.push({ t: f.timeMs, part: c.id, obstacle: b.id, gap, lineWitnessWorld: n.point });
      }
    }
  }
  noFailures(errors, 'exact segment/box distance');
});

test('active full44 scripted slot approach has supported feet and no explicit-solid or moving-capsule overlap', () => {
  const errors = []; // Geometry comes from sampled supports, not image brightness.
  for (const f of frames.filter(f => f.player.active)) {
    const b = f.player.bounds;
    near((b.max[0] - b.min[0]) * S, 44, 'player full X'); near((b.max[1] - b.min[1]) * S, 44, 'player full Y');
    near(b.min[2], 240, 'declared half deck foot'); near(b.max[2] - b.min[2], 102, 'declared envelope height');
    // This exact axis-aligned rectangle is inside the inherited half deck.
    assert.ok(b.min[0] >= 910 && b.max[0] <= 984 && b.min[1] >= 540 && b.max[1] <= 608);
    for (const c of [...f.staticComponents, ...f.supportComponents].filter(c => ['box', 'box-with-bore'].includes(c.shape))) {
      // A drilled-box outer overlap is only reported as conservative, never
      // invented exact contact; current player should have no outer overlap.
      const overlap = intersect(b, c.bounds);
      if (positive(overlap)) errors.push({ t: f.timeMs, obstacle: c.id, kind: c.shape === 'box' ? 'exact-box' : 'outer-box-needs-bore-review', overlap });
    }
    const headGap = pointBox(W(f.motion.head), worldBox(b)) - 20;
    if (headGap < -E) errors.push({ t: f.timeMs, obstacle: 'head', gap: headGap });
    for (const c of f.components.filter(c => ['capsule', 'capsule-bound'].includes(c.shape))) {
      const gap = segmentBox(...line(c), worldBox(b)).distance - c.radiusWorld;
      if (gap < -E) errors.push({ t: f.timeMs, obstacle: c.id, gap });
    }
    for (const c of f.character.components) {
      if (c.shape === 'oriented-box') {
        // The current authored facing is cardinal, so these foot bounds are exact.
        assert.deepEqual(f.character.facing, [0, 1]);
        if (positive(intersect(b, c.bounds))) errors.push({ t: f.timeMs, obstacle: c.id, kind: 'exact-oriented-cardinal-foot' });
      } else {
        const gap = segmentBox(...line(c), worldBox(b)).distance - c.radiusWorld;
        if (gap < -E) errors.push({ t: f.timeMs, obstacle: c.id, gap });
      }
    }
  }
  noFailures(errors, 'player conservative-envelope risk, not player anatomical injury');
});

test('guide material bounds, follower and moving boxes stay disjoint from finite NPC and active player', () => {
  const risks = [];
  for (const f of frames) {
    const actors = [...f.character.components, ...(f.player.active ? [{ id: 'player-envelope', bounds: f.player.bounds }] : [])];
    for (const part of f.components.filter(c => ['arc-cell-bound', 'box', 'sphere-bound'].includes(c.shape) && c.id !== 'head')) {
      for (const actor of actors) if (positive(intersect(part.bounds, actor.bounds))) risks.push({ t: f.timeMs, part: part.id, actor: actor.id });
    }
  }
  // Disjoint containing bounds prove disjoint material at that sample. Were
  // they to overlap, this would be a review risk, not an exact collision label.
  noFailures(risks, 'conservative bounds require a material-specific review');
});

test('new bore admits the complete shaft and spherical cap; retained compression equals geometric clearance', () => {
  const s = plan.slot, radius = s.sheath.radiusWorld;
  const mouth = sample(s.insertStartMs), retained = sample(s.insertEndMs), pressed = sample(8000);
  assert.equal(mouth.slot.state, 'inserting'); assert.equal(retained.slot.retained, true);
  assert.equal(sample(s.readyTimeMs - .001).slot.state, 'not-ready');
  assert.equal(sample(s.readyTimeMs).slot.state, 'ready');
  near(pressed.plate.desiredDepthWorld, 2, 'post-insertion press requested');
  near(pressed.plate.actualDepthWorld, .4, 'finite bore slack allowed'); assert.equal(pressed.plate.blocked, true);
  for (const f of frames.filter(f => f.timeMs >= s.insertStartMs)) {
    const shaft = f.slot.sheath, tip = shaft.tip, grip = shaft.grip;
    near(tip[1], grip[1], 'rigid axial Y'); near(tip[2], grip[2], 'rigid axial Z');
    for (const part of [f.slot.receiver, { bore: f.plate.bore, bounds: f.plate.bounds }]) {
      const outer = intersect(shaft.bounds, part.bounds);
      if (!positive(outer)) continue;
      const radialOffset = Math.hypot((tip[1] - part.bore.centerYZ[0]) * S, tip[2] - part.bore.centerYZ[1]);
      assert.ok(radialOffset + radius <= part.bore.radiusWorld + E, `capsule fits cylinder at ${f.timeMs}`);
      assert.ok(outer.min[0] >= part.bore.xRange[0] - E && outer.max[0] <= part.bore.xRange[1] + E,
        `whole axial overlap, including spherical tip, inside finite bore at ${f.timeMs}`);
    }
    if (f.slot.retained) near(distance(tip, s.sheath.finalTip), 0, 'tool remains in physical slot');
  }
  // At the maximum allowed offset the shaft touches the bore; any extra
  // downward translation would intersect material by the circle inequality.
  near(pressed.plate.bore.radiusWorld - radius, pressed.plate.actualDepthWorld, 'clearance exhaustion');
});

test('visible finite rest closes the preserved two-hole downward-translation counterexample', () => {
  const r = plan.slot.sheath.radiusWorld, clearance = plan.slot.bore.radiusWorld - r;
  // Retain the original counterexample independently: without a third solid,
  // lower the rigid shaft by c and the plate by 2c. Both circular holes fit.
  const freeShaftZ = plan.slot.bore.centerYZ[1] - clearance;
  const lowerPlateHoleZ = plan.slot.bore.centerYZ[1] - 2 * clearance;
  near(Math.abs(freeShaftZ - plan.slot.bore.centerYZ[1]) + r, plan.slot.bore.radiusWorld, 'fixed receiver still admits shifted shaft');
  near(Math.abs(freeShaftZ - lowerPlateHoleZ) + r, plan.slot.bore.radiusWorld, 'moving plate still admits shifted shaft');
  assert.ok(2 * clearance > plan.slot.latchCompressionWorld + E);
  for (const f of frames.filter(f => f.slot.retained)) {
    const rest = f.staticComponents.find(c => c.id === plan.slot.rest.id);
    assert.ok(rest && rest.shape === 'box', 'actual finite third support must be present, not just a flag');
    assert.deepEqual(f.slot.rest, rest);
    near(rest.bounds.min[2], 240, 'rest reaches the deck');
    assert.ok(rest.bounds.max[2] > rest.bounds.min[2]);
    const [a, b] = line(f.slot.sheath), support = worldBox(rest.bounds);
    near(segmentBox(a, b, support).distance - r, 0, 'current whole capsule touches real support');
    const shifted = [a, b].map(p => [p[0], p[1], p[2] - clearance]);
    near(segmentBox(...shifted, support).distance - r, -clearance, 'old free-shaft witness now penetrates solid rest');
    assert.ok(!positive(intersect(rest.bounds, f.player.bounds)), 'support must not occupy player envelope');
  }
  // This closes one translation DOF in the prescribed axial rigid-interface
  // model only; it does not prove rotating-body equilibrium or load capacity.
});

test('finite input/clamping and clone boundaries preserve old data and repeatable results', () => {
  const before = JSON.stringify([plan, base, rawProfile, study]);
  assert.deepEqual(sample(-1), sample(0)); assert.deepEqual(sample(study.durationMs + 1), sample(study.durationMs));
  for (const t of [NaN, Infinity, -Infinity]) assert.throws(() => sample(t));
  assert.throws(() => sampleBellSequenceV7(structuredClone(study), 0));
  const changed = sample(8000); changed.slot.sheath.tip[0] = -100; changed.character.joints.pelvis[0] = -100;
  assert.notEqual(sample(8000).slot.sheath.tip[0], -100);
  assert.equal(JSON.stringify([plan, base, rawProfile, study]), before);
});
