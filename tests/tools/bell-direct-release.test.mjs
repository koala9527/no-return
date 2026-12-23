import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { compileBellCharacterProfile, sampleBellCharacter } from '../../tools/lib/bell-character-profile.mjs';
import { compileBellDirectRelease, sampleBellDirectRelease } from '../../tools/lib/bell-direct-release.mjs';
import { compileBellHeldGeometry, sampleBellHeldGeometry } from '../../tools/lib/bell-held-geometry.mjs';

// Independent acceptance of the new first-swing slice; no old grip certificate
// transfer. Samples find real counterexamples, never prove continuous clearance.
const root = fileURLToPath(new URL('../../', import.meta.url));
const dir = 'tasks/campaign-refactor/evidence/2026-12-01/';
const read = p => JSON.parse(fs.readFileSync(root + p));
const sha = p => createHash('sha256').update(fs.readFileSync(root + p)).digest('hex');
const rawProfile = read(dir + 'bell-character-profile-v6.json');
const plan = read(dir + 'direct-release-v6.json');
const profile = compileBellCharacterProfile(rawProfile), study = compileBellDirectRelease(plan, profile);
const oldPlan = read(dir + 'bell-held-strike-v4.json'), baseline = read(dir + 'bell-mechanism-v2.json');
const old = compileBellHeldGeometry(oldPlan, baseline);
const S = rawProfile.worldPerImage, E = 1e-7;
const xyz = v => Array.isArray(v) ? v : [v.x, v.y, v.z];
const W = p => { p = xyz(p); return [p[0] * S, p[1] * S, p[2]]; };
const add = (a, b) => a.map((x, i) => x + b[i]);
const sub = (a, b) => a.map((x, i) => x - b[i]);
const mul = (a, s) => a.map(x => x * s);
const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);
const len = a => Math.hypot(...a);
const dist = (a, b) => len(sub(W(a), W(b)));
const near = (a, b, msg, eps = E) => assert.ok(Math.abs(a - b) <= eps, `${msg}: ${a} != ${b}`);
const clamp = x => Math.max(0, Math.min(1, x));
const times = [...new Set([0, ...plan.motion.keyframes.map(k => k.timeMs), plan.releaseTimeMs, plan.withdrawEndMs,
  plan.firstSwingEndMs, ...Array.from({ length: Math.ceil(study.durationMs / 20) + 1 }, (_, i) => Math.min(study.durationMs, i * 20))])].sort((a, b) => a - b);
const frames = new Map(times.map(t => [t, sampleBellDirectRelease(study, t)]));
const sample = t => frames.get(t) ?? sampleBellDirectRelease(study, t);
const pointSegment = (p, a, b) => {
  const d = sub(b, a), dd = dot(d, d), u = dd ? clamp(dot(sub(p, a), d) / dd) : 0;
  const point = add(a, mul(d, u)); return { distance: len(sub(p, point)), point, parameter: u };
};
const pointBox = (p, b) => Math.hypot(...p.map((x, i) => Math.max(0, b.min[i] - x, x - b.max[i])));
// Segment-box exact minimization: squared distance is quadratic between slab
// crossings. Enumerate those intervals and evaluate their analytic stationary point.
function segmentBox(a, b, box) {
  const d = sub(b, a), cuts = [0, 1];
  for (let i = 0; i < 3; i++) if (d[i]) for (const wall of [box.min[i], box.max[i]]) {
    const u = (wall - a[i]) / d[i]; if (u > 0 && u < 1) cuts.push(u);
  }
  cuts.sort((a, b) => a - b); let best = { distance: Infinity };
  for (let j = 1; j < cuts.length; j++) {
    const lo = cuts[j - 1], hi = cuts[j], midpoint = add(a, mul(d, (lo + hi) / 2));
    let quadratic = 0, linear = 0;
    for (let i = 0; i < 3; i++) {
      const wall = midpoint[i] < box.min[i] ? box.min[i] : midpoint[i] > box.max[i] ? box.max[i] : null;
      if (wall !== null) { quadratic += d[i] ** 2; linear += d[i] * (a[i] - wall); }
    }
    for (const u of [lo, hi, ...(quadratic ? [Math.max(lo, Math.min(hi, -linear / quadratic))] : [])]) {
      const p = add(a, mul(d, u)), distance = pointBox(p, box);
      if (distance < best.distance) best = { distance, point: p, parameter: u };
    }
  }
  return best;
}
const worldBox = b => ({ min: W(b.min), max: W(b.max) });
const line = c => c.from ? [W(c.from), W(c.to)] : c.lines?.[0]?.map(W);
const plain = x => JSON.parse(JSON.stringify(x));
// Independent constrained closest pair of two finite segments: interior stationary
// point plus minima on all four parameter-square edges, including zero segments.
function segments(a, b, c, d) {
  const u = sub(b, a), v = sub(d, c), w = sub(a, c);
  const A = dot(u, u), B = dot(u, v), C = dot(v, v), D = dot(u, w), F = dot(v, w);
  if (A < 1e-20) { const n = pointSegment(a, c, d); return { distance: n.distance, left: a, right: n.point }; }
  if (C < 1e-20) { const n = pointSegment(c, a, b); return { distance: n.distance, left: n.point, right: c }; }
  const candidates = [[0, clamp(F / C)], [1, clamp((B + F) / C)], [clamp(-D / A), 0], [clamp((B - D) / A), 1]];
  const determinant = A * C - B * B;
  if (determinant > 1e-12) {
    const s = (B * F - C * D) / determinant, t = (A * F - B * D) / determinant;
    if (s >= 0 && s <= 1 && t >= 0 && t <= 1) candidates.push([s, t]);
  }
  return candidates.map(([s, t]) => {
    const left = add(a, mul(u, s)), right = add(c, mul(v, t)); return { left, right, distance: len(sub(left, right)) };
  }).sort((x, y) => x.distance - y.distance)[0];
}
function finiteTree(v, label) {
  if (typeof v === 'number') assert.ok(Number.isFinite(v), label);
  else if (v && typeof v === 'object') for (const [k, value] of Object.entries(v)) finiteTree(value, `${label}.${k}`);
}
function checkBones(c) {
  assert.equal(c.limbs.length, 4);
  for (const limb of c.limbs) {
    const arm = limb.id.startsWith('arm'), wanted = arm ? [profile.dimensions.upperArm, profile.dimensions.forearm]
      : [profile.dimensions.upperLeg, profile.dimensions.lowerLeg];
    assert.deepEqual(limb.lengthsWorld, wanted);
    near(dist(limb.start, limb.middle), wanted[0], `${limb.id} first segment`);
    near(dist(limb.middle, limb.end), wanted[1], `${limb.id} second segment`);
  }
  near((c.movementEnvelope.max[0] - c.movementEnvelope.min[0]) * S, 40, 'full40 X');
  near((c.movementEnvelope.max[1] - c.movementEnvelope.min[1]) * S, 40, 'full40 Y');
  assert.deepEqual(c.dimensionsWorld, profile.dimensions);
}

test('bound input sources stay explicit candidates; no old body measurement or approval is inherited', () => {
  for (const b of [...rawProfile.sourceBindings, ...plan.sourceBindings, plan.profileSource]) assert.equal(sha(b.path), b.sha256, b.path);
  for (const p of [rawProfile, plan]) {
    assert.equal(p.productionApproved, false); assert.equal(p.userReview, 'pending'); assert.equal(p.artReview, 'pending');
  }
  for (const f of frames.values()) { assert.equal(f.poseApproved, false); assert.equal(f.physicsVerified, false); }
});

test('one set of actual arm/leg lengths across presets, blends and release; finite hands/feet are retained', () => {
  const poses = ['stand', 'sit', 'grip', 'withdraw', 'pillar'];
  const characters = poses.map(p => sampleBellCharacter(profile, 0, p));
  for (let i = 1; i < poses.length; i++) for (const t of [0, 250, 500, 750, 1000]) {
    characters.push(sampleBellCharacter(profile, t, { keyframes: [{ timeMs: 0, pose: poses[i - 1] }, { timeMs: 1000, pose: poses[i] }] }));
  }
  characters.push(...[...frames.values()].map(f => f.character));
  for (const c of characters) {
    checkBones(c); finiteTree(c, c.poseFrom); assert.equal(c.targetsReachable, true, JSON.stringify(c.diagnostics));
    assert.equal(c.hands.length, 2); assert.equal(c.feet.length, 2);
    for (const h of c.hands) assert.ok(h.radiusWorld > 0);
    for (const f of c.feet) { assert.equal(f.vertices.length, 8); assert.ok(f.dimensionsWorld.every(v => v > 0)); }
  }
});

test('unreachable requests disclose error while preserving bones; per-action dimensions are rejected', () => {
  const r = profile.defaultRoot;
  const c = sampleBellCharacter(profile, 0, { keyframes: [{ timeMs: 0, pose: 'sit', handsWorld: [[r[0] + 100, r[1], r[2]], [r[0] - 100, r[1], r[2]]] }] });
  checkBones(c); assert.equal(c.targetsReachable, false);
  assert.ok(c.diagnostics.length >= 2); assert.ok(c.limbs.filter(x => x.id.startsWith('arm')).every(x => x.targetErrorWorld > 100));
  assert.throws(() => sampleBellCharacter(profile, 0, { keyframes: [{ timeMs: 0, pose: 'sit', dimensions: { upperArm: 99 } }] }));
});

test('phase boundaries are spatially continuous for every finite joint and complete mechanism component', () => {
  const cuts = [...new Set([...plan.motion.keyframes.map(k => k.timeMs), plan.releaseTimeMs, plan.withdrawEndMs, plan.firstSwingEndMs])];
  for (const t of cuts) {
    const a = sample(t - 1e-4), b = sample(t + 1e-4);
    for (const key of Object.keys(a.character.joints)) assert.ok(dist(a.character.joints[key], b.character.joints[key]) < .01, `${t} ${key}`);
    for (const group of ['components', 'staticComponents', 'supportComponents']) {
      assert.deepEqual(a[group].map(c => c.id), b[group].map(c => c.id));
      for (let i = 0; i < a[group].length; i++) for (const end of ['min', 'max']) {
        assert.ok(dist(a[group][i].bounds[end], b[group][i].bounds[end]) < .01, `${t} ${a[group][i].id}`);
      }
      for (let i = 0; i < a[group].length; i++) {
        const left = a[group][i], right = b[group][i];
        for (let j = 0; j < (left.lines?.length ?? 0); j++) for (let k = 0; k < left.lines[j].length; k++) {
          assert.ok(dist(left.lines[j][k], right.lines[j][k]) < .01, `${t} ${left.id} line endpoint`);
        }
        if (left.grip) assert.ok(dist(left.grip, right.grip) < .01, `${t} ${left.id} grip`);
      }
    }
  }
});

test('initial same head is tangent to both finite thighs and both hands meet their own permanent grips', () => {
  const f = sample(0), h = W(f.motion.head), R = plan.motion.headRadiusWorld;
  for (const side of [0, 1]) {
    const thigh = f.character.components.find(c => c.id === `upper-leg-${side}`);
    near(pointSegment(h, ...line(thigh)).distance, R + thigh.radiusWorld, `lap thigh ${side}`, 1e-6);
    assert.ok(dist(f.character.hands[side].center, f.handles[side].grip) < 1e-6, 'initial actual hand must grip; requested target alone is insufficient');
  }
  near(dist(f.motion.head, f.lapHead), 0, 'lapHead actual');
});

test('first swing starts at the held pose with fixed pivot; no old-v4 hoist/reposition staging', () => {
  const first = sample(0), release = sample(plan.releaseTimeMs), after = sample(plan.releaseTimeMs + 20);
  assert.ok(oldPlan.clips.pre.keyframes.some(k => k.pivotHeightWorld === 560), 'old hoist counterexample retained');
  near(dist(first.motion.head, release.motion.head), 0, 'held to release');
  assert.ok(dist(after.motion.head, release.motion.head) > 0, 'same head immediately moves after release');
  for (const f of frames.values()) {
    near(dist(first.motion.pivot, f.motion.pivot), 0, 'fixed pivot');
    near(f.motion.slideWorld, 0, 'no hidden slide');
    near(dist(f.motion.pivot, f.motion.head), plan.motion.ropeLengthWorld, 'same rope length');
    const theta = f.motion.angleDegrees * Math.PI / 180, p = plan.motion.pivotImage;
    near(f.motion.head.x, p[0] + plan.motion.horizontalAxis[0] * 140 * Math.sin(theta) / S, 'independent X');
    near(f.motion.head.y, p[1] + plan.motion.horizontalAxis[1] * 140 * Math.sin(theta) / S, 'independent Y');
    near(f.motion.head.z, plan.motion.keyframes[0].pivotHeightWorld - 140 * Math.cos(theta), 'independent Z');
  }
  const swing = [...frames.values()].filter(f => f.timeMs >= plan.releaseTimeMs && f.timeMs <= plan.firstSwingEndMs);
  for (let i = 1; i < swing.length; i++) assert.ok(swing[i].motion.head.y >= swing[i - 1].motion.head.y - E, 'no staging reverse');
  assert.ok(swing.some(f => f.motion.head.y > 608 && f.motion.head.y < 652), 'sphere center reaches the actual ramp range');
});

test('all old moving IDs, fixed props and original floor/rail/column inventories survive; changes are explicit', () => {
  const original = sampleBellHeldGeometry(old, 'core', 0), initial = sample(0);
  const expectedMoving = [...original.components, ...original.handles].map(c => c.id).sort();
  assert.equal(original.components.length, 108);
  for (const f of frames.values()) {
    assert.deepEqual(f.components.map(c => c.id).sort(), expectedMoving);
    for (const group of ['components', 'staticComponents', 'supportComponents']) {
      assert.deepEqual(f[group].map(c => c.id), initial[group].map(c => c.id));
      for (const c of f[group]) { assert.ok(c.bounds.min.every((v, i) => v <= c.bounds.max[i])); finiteTree(c, c.id); }
    }
  }
  for (const c of [...original.staticComponents, ...original.fixedComponents]) {
    assert.deepEqual(initial.staticComponents.find(x => x.id === c.id), c, `retained ${c.id}`);
  }
  for (const c of original.supportComponents.filter(c => c.id !== 'low-beam-v4-support')) {
    assert.deepEqual(initial.supportComponents.find(x => x.id === c.id), c, `unchanged ${c.id}`);
  }
  assert.notDeepEqual(plan.footPlate.bounds, oldPlan.supportOverride.bounds);
  assert.ok(plan.knownConflicts.some(x => x.id === 'new-plate-old-slot-disconnected'));
});

test('actual finite soles and pelvis geometrically meet declared plate/seat; no load approval implied', () => {
  for (const f of frames.values()) {
    const plate = f.supportComponents.find(c => c.id === 'foot-beam-neutral-reference').bounds;
    const seat = f.supportComponents.find(c => c.id === 'v6-seat-pan').bounds;
    for (const foot of f.character.feet) {
      near(Math.min(...foot.vertices.map(p => p[2])), plate.max[2], `${foot.id} sole`);
      for (const p of foot.vertices) for (let i = 0; i < 2; i++) assert.ok(p[i] >= plate.min[i] - E && p[i] <= plate.max[i] + E, 'whole foot inside plate');
    }
    const pelvis = f.character.components.find(c => c.id === 'pelvis');
    near(pelvis.bounds.min[2], seat.max[2], 'pelvis actual contact');
    assert.ok([0, 1].every(i => pelvis.bounds.min[i] >= seat.min[i] && pelvis.bounds.max[i] <= seat.max[i]));
    assert.equal(f.supportDiagnostics.seat.loadApproved, false);
    assert.ok(f.supportDiagnostics.feet.every(x => x.loadApproved === false));
  }
});

test('new solid seat legs do not penetrate the separate solid foot plate without an authored opening', () => {
  const f = sample(0), plate = f.supportComponents.find(c => c.id === 'foot-beam-neutral-reference');
  const overlaps = f.staticComponents.filter(c => c.id.startsWith('v6-seat-leg-')).map(c => ({
    id: c.id, min: c.bounds.min.map((x, i) => Math.max(x, plate.bounds.min[i])),
    max: c.bounds.max.map((x, i) => Math.min(x, plate.bounds.max[i])),
  })).filter(b => b.min.every((x, i) => b.max[i] - x > E));
  assert.equal(overlaps.length, 0, `exact solid box intersections; no hole/join in sampled geometry: ${JSON.stringify(overlaps)}`);
});

test('finite character capsules do not penetrate exact support/static boxes at checked first-swing poses', () => {
  const failures = [];
  for (const f of frames.values()) {
    const boxes = [...f.staticComponents, ...f.supportComponents].filter(c => c.shape === 'box');
    for (const c of f.character.components.filter(c => c.shape === 'capsule' || c.shape === 'sphere')) for (const b of boxes) {
      const nearest = segmentBox(...line(c), worldBox(b.bounds)), clearance = nearest.distance - c.radiusWorld;
      if (clearance < -1e-6) failures.push({ t: f.timeMs, component: c.id, obstacle: b.id, clearanceWorld: clearance, centerlineWitnessWorld: nearest.point });
    }
  }
  assert.equal(failures.length, 0, `exact capsule-box witnesses (first8): ${JSON.stringify(failures.slice(0, 8))}; total=${failures.length}`);
});

test('same head does not penetrate finite character capsules during hold/release/first swing', () => {
  const failures = [];
  for (const f of frames.values()) for (const c of f.character.components.filter(c => ['capsule', 'sphere'].includes(c.shape))) {
    const nearest = pointSegment(W(f.motion.head), ...line(c)), gap = nearest.distance - plan.motion.headRadiusWorld - c.radiusWorld;
    if (gap < -1e-6) failures.push({ t: f.timeMs, component: c.id, clearanceWorld: gap, centerlineWitnessWorld: nearest.point });
  }
  assert.equal(failures.length, 0, `exact sphere-capsule witnesses (first8): ${JSON.stringify(failures.slice(0, 8))}; total=${failures.length}`);
});

test('head has no exact fixed/support box penetration; zero-width proxies cannot hide obstacles', () => {
  const failures = [];
  for (const f of frames.values()) for (const c of [...f.staticComponents, ...f.supportComponents].filter(c => c.shape === 'box')) {
    const gap = pointBox(W(f.motion.head), worldBox(c.bounds)) - plan.motion.headRadiusWorld;
    if (gap < -1e-6) failures.push({ t: f.timeMs, obstacle: c.id, clearanceWorld: gap });
  }
  assert.equal(failures.length, 0, JSON.stringify(failures.slice(0, 8)));
});

test('finite limbs versus rope/link/braces/opposite handle have no actual solid intersection at checked poses', () => {
  const failures = [], localOwnContacts = [];
  for (const f of frames.values()) {
    const moving = f.components.filter(c => ['capsule', 'capsule-bound'].includes(c.shape));
    for (const c of f.character.components.filter(c => ['capsule', 'sphere'].includes(c.shape))) for (const m of moving) {
      const near = segments(...line(c), ...line(m)), gap = near.distance - c.radiusWorld - m.radiusWorld;
      if (gap >= -1e-6) continue;
      // A real point in both solids, not a conservative AABB overlap.
      const witness = add(near.left, mul(sub(near.right, near.left), c.radiusWorld / (c.radiusWorld + m.radiusWorld)));
      const record = { t: f.timeMs, character: c.id, mechanism: m.id, gapWorld: gap, witnessWorld: witness };
      const side = /^(hand|forearm)-([01])$/.exec(c.id)?.[2];
      if (side !== undefined && m.id === `permanent-handle-${side}`) {
        record.distanceToGripWorld = len(sub(witness, W(m.grip)));
        // This only checks a counterexample witness. It does NOT certify the
        // entire new-rig contact intersection or transfer the v5 radius6 proof.
        if (record.distanceToGripWorld <= 6 + E) localOwnContacts.push(record);
        else failures.push(record);
      } else failures.push(record);
    }
  }
  assert.equal(failures.length, 0, `actual capsule/capsule witnesses: ${JSON.stringify(failures.slice(0, 8))}; total=${failures.length}`);
  assert.ok(localOwnContacts.length > 0, 'finite own-handle contacts remain present and separately uncertified');
});

test('guide/rope/link capsule segments do not enter exact static/support boxes in the first slice', () => {
  const failures = [];
  for (const f of frames.values()) {
    const moving = f.components.filter(c => ['capsule', 'capsule-bound'].includes(c.shape));
    const boxes = [...f.staticComponents, ...f.supportComponents].filter(c => c.shape === 'box');
    for (const c of moving) for (const b of boxes) {
      const near = segmentBox(...line(c), worldBox(b.bounds)), gap = near.distance - c.radiusWorld;
      if (gap < -1e-6) failures.push({ t: f.timeMs, component: c.id, obstacle: b.id, clearanceWorld: gap, centerlineWitnessWorld: near.point });
    }
  }
  assert.equal(failures.length, 0, `actual moving-capsule/box witnesses: ${JSON.stringify(failures.slice(0, 8))}; total=${failures.length}`);
});

test('clamped ends, invalid inputs and snapshots preserve sources and deterministic results', () => {
  const before = JSON.stringify([rawProfile, plan, profile, study]);
  const a = sampleBellDirectRelease(study, -1), b = sampleBellDirectRelease(study, 0);
  assert.deepEqual(a, b); assert.deepEqual(sampleBellDirectRelease(study, study.durationMs + 100), sample(study.durationMs));
  for (const t of [NaN, Infinity, -Infinity]) {
    assert.throws(() => sampleBellCharacter(profile, t, 'sit')); assert.throws(() => sampleBellDirectRelease(study, t));
  }
  assert.throws(() => sampleBellDirectRelease(structuredClone(study), 0));
  const bad = plain(plan); bad.motion.keyframes[1].pivotHeightWorld += 1;
  assert.throws(() => compileBellDirectRelease(bad, profile), /pivot|hoist/);
  for (const end of [plan.withdrawEndMs - 1, plan.firstSwingEndMs - 1, study.durationMs + 1]) {
    const badEnd = plain(plan); badEnd.firstSwingEndMs = end;
    assert.throws(() => compileBellDirectRelease(badEnd, profile), /first swing end/);
  }
  const badProfile = plain(rawProfile); badProfile.dimensions.forearm = -1;
  assert.throws(() => compileBellCharacterProfile(badProfile));
  const frame = sampleBellDirectRelease(study, 1000); frame.character.joints.pelvis[0] += 1000;
  assert.notDeepEqual(frame.character.joints.pelvis, sampleBellDirectRelease(study, 1000).character.joints.pelvis);
  assert.equal(JSON.stringify([rawProfile, plan, profile, study]), before);
});
