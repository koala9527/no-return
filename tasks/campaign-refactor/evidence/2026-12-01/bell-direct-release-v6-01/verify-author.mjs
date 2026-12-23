import fs from 'node:fs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { compileBellCharacterProfile, sampleBellCharacter } from '../../../../../tools/lib/bell-character-profile.mjs';
import { compileBellDirectRelease, sampleBellDirectRelease } from '../../../../../tools/lib/bell-direct-release.mjs';

const root = fileURLToPath(new URL('../../../../../', import.meta.url)), day = 'tasks/campaign-refactor/evidence/2026-12-01/';
const read = p => JSON.parse(fs.readFileSync(root + p, 'utf8'));
const P = read(day + 'bell-character-profile-v6.json'), M = read(day + 'direct-release-v6.json');
const p = compileBellCharacterProfile(P), study = compileBellDirectRelease(M, p), S = p.worldPerImage;
const hash = path => createHash('sha256').update(fs.readFileSync(root + path)).digest('hex');
const length = (a, b) => Math.hypot(...a.map((v, i) => (v - b[i]) * (i < 2 ? S : 1)));
const near = (a, b, e = 1e-8) => assert.ok(Math.abs(a - b) <= e, `${a} != ${b}`);
const checks = [], failures = [];
function check(id, fn) { try { fn(); checks.push({ id, pass: true }); } catch (e) { checks.push({ id, pass: false, message: e.message }); failures.push(id); } }
const capsuleDistance = (point, a, b) => {
  const d = b.map((v, i) => (v - a[i]) * (i < 2 ? S : 1)), v = point.map((x, i) => (x - a[i]) * (i < 2 ? S : 1));
  const dd = d.reduce((n, x) => n + x * x, 0), q = dd ? Math.max(0, Math.min(1, d.reduce((n, x, i) => n + x * v[i], 0) / dd)) : 0;
  return Math.hypot(...v.map((x, i) => x - q * d[i]));
};
const overlaps = (a, b) => a.min.every((v, i) => v < b.max[i] - 1e-9 && a.max[i] > b.min[i] + 1e-9);
let minHeadBodyGap = Infinity, minHeadBodyAt, broadphase = [];
const samples = [];
check('frozen source profiles bind raw bytes', () => assert.equal(hash(M.profileSource.path), M.profileSource.sha256));
check('named stand/sit/grip/withdraw/pillar have fixed dimensions, finite reachable limbs', () => {
  for (const name of ['stand', 'sit', 'grip', 'withdraw', 'pillar']) {
    const s = sampleBellCharacter(p, 0, name); assert.equal(s.targetsReachable, true, name);
    assert.deepEqual(s.dimensionsWorld, P.dimensions); assert.equal(s.components.length, 17);
    for (const l of s.limbs) { near(length(l.start, l.middle), l.lengthsWorld[0]); near(length(l.middle, l.end), l.lengthsWorld[1]); }
    if (name === 'stand') near(s.components.find(c => c.id === 'character-head').bounds.max[2] - s.root[2], 102);
  }
});
check('all first-slice joints fixed length, all seat/soles supported, inventory persistent at5ms', () => {
  let inventory;
  for (let t = 0; t <= 2600; t += 5) {
    const s = sampleBellDirectRelease(study, t), ids = [...s.components, ...s.staticComponents, ...s.supportComponents].map(c => c.id);
    inventory ??= ids; assert.deepEqual(ids, inventory); assert.equal(s.character.timeMs, t);
    assert.equal(s.character.targetsReachable, true, `t${t}`);
    assert.equal(s.supportDiagnostics.seat.geometricContact, true, `seat t${t}`);
    assert.ok(s.supportDiagnostics.feet.every(f => f.geometricContact), `feet t${t}`);
    for (const l of s.character.limbs) { near(length(l.start, l.middle), l.lengthsWorld[0]); near(length(l.middle, l.end), l.lengthsWorld[1]); }
    const actor = s.character.movementEnvelope; near((actor.max[0] - actor.min[0]) * S, 40); near((actor.max[1] - actor.min[1]) * S, 40);
    assert.ok(actor.min[0] >= 910 && actor.max[0] <= 984 && actor.min[1] >= 540 && actor.max[1] <= 608);
    for (const c of s.character.components) {
      if (['capsule', 'sphere'].includes(c.shape)) {
        const gap = capsuleDistance([s.motion.head.x, s.motion.head.y, s.motion.head.z], c.from, c.to) - 20 - c.radiusWorld;
        if (gap < minHeadBodyGap) { minHeadBodyGap = gap; minHeadBodyAt = { t, component: c.id }; }
      }
      for (const o of [...s.components.filter(c => c.id !== 'head' && !c.id.startsWith('permanent-handle')), ...s.staticComponents]) {
        if (overlaps(c.bounds, o.bounds) && broadphase.length < 50) broadphase.push({ t, character: c.id, other: o.id, classification: 'conservative-AABB-overlap-only' });
      }
    }
    if ([0, 800, 1200, 1600, 2400, 2600].includes(t)) samples.push({ t, phase: s.phase, root: s.character.root, head: s.motion.head,
      counts: [s.components.length, s.staticComponents.length, s.supportComponents.length, s.character.components.length], support: s.supportDiagnostics,
      gripTargets: s.grip.targets, joints: s.character.joints });
  }
});
check('lap is same sphere tangent to both full thigh ends, grips are matched without crossed hands', () => {
  const s = sampleBellDirectRelease(study, 0), H = [s.motion.head.x, s.motion.head.y, s.motion.head.z];
  for (const side of [0, 1]) {
    const leg = s.character.components.find(c => c.id === `upper-leg-${side}`);
    near(capsuleDistance(H, leg.from, leg.to), 20 + leg.radiusWorld);
    near(length(s.grip.targets[side], s.character.joints[`wrist-${side}`]), 0);
    assert.ok((s.character.joints[`shoulder-${side}`][0] - 949) * (s.handles[side].grip[0] - 949) > 0);
  }
});
check('same head leaves directly with no pivot lift/slide or hidden preliminary animation', () => {
  for (const t of [0, 400, 800, 1000, 1600, 2400, 2600]) {
    const s = sampleBellDirectRelease(study, t); assert.deepEqual(s.motion.pivot, { x: 949, y: 607, z: 420 });
    near(length([s.motion.pivot.x, s.motion.pivot.y, s.motion.pivot.z], [s.motion.head.x, s.motion.head.y, s.motion.head.z]), 140);
    assert.equal(s.components.filter(c => c.id === 'head').length, 1);
    if (t <= 800) assert.deepEqual(s.motion.head, s.lapHead);
  }
  const mid = sampleBellDirectRelease(study, 1600); assert.deepEqual(mid.motion.head, { x: 949, y: 607, z: 280 });
  assert.ok(sampleBellDirectRelease(study, 801).motion.head.y > mid.lapHead.y);
});
check('exact sphere/capsule finite body samples have no negative gap beyond rounding', () => assert.ok(minHeadBodyGap >= -1e-8, `${minHeadBodyGap} at ${JSON.stringify(minHeadBodyAt)}`));
check('sample boundary continuity and deterministic no implicit clock', () => {
  for (const t of [800, 1200, 2400]) {
    const a = sampleBellDirectRelease(study, t - .001), b = sampleBellDirectRelease(study, t + .001);
    assert.ok(length([a.motion.head.x, a.motion.head.y, a.motion.head.z], [b.motion.head.x, b.motion.head.y, b.motion.head.z]) < .001);
    for (const id of Object.keys(a.character.joints)) assert.ok(length(a.character.joints[id], b.character.joints[id]) < .002);
  }
  assert.deepEqual(sampleBellDirectRelease(study, 1100), sampleBellDirectRelease(study, 1100));
});
check('unreachable external hand target reports RED but never stretches arm', () => {
  const s = sampleBellCharacter(p, 0, { keyframes: [{ timeMs: 0, pose: 'stand', handsWorld: [[500, 500, 0], [949, 585, 300]] }] });
  assert.ok(!s.targetsReachable); assert.ok(s.limbs.some(l => l.targetErrorWorld > 0));
  for (const l of s.limbs) { near(length(l.start, l.middle), l.lengthsWorld[0]); near(length(l.middle, l.end), l.lengthsWorld[1]); }
  assert.throws(() => sampleBellCharacter(p, 0, { keyframes: [{ timeMs: 0, pose: 'sit', upperArm: 25 }] }));
});
check('invalid input rejected and source objects unchanged', () => {
  const before = JSON.stringify([P, M]); assert.throws(() => sampleBellDirectRelease(study, Infinity));
  assert.throws(() => sampleBellCharacter(p, NaN, 'stand'));
  const bad = structuredClone(M); bad.motion.keyframes[2].pivotHeightWorld = 500; assert.throws(() => compileBellDirectRelease(bad, p));
  sampleBellDirectRelease(study, 700); assert.equal(JSON.stringify([P, M]), before);
  assert.equal(sampleBellDirectRelease(study, 700).productionApproved, false);
});
const result = { schemaVersion: 1, recordedAt: new Date().toISOString(), checks, passed: checks.filter(c => c.pass).length, failed: failures.length,
  sourceHashes: Object.fromEntries(['tools/lib/bell-character-profile.mjs', 'tools/lib/bell-direct-release.mjs', day + 'bell-character-profile-v6.json', day + 'direct-release-v6.json'].map(path => [path, hash(path)])),
  samples, finiteSampleDiagnostics: { sampleStepMs: 5, sampleCount: 521, minHeadBodyGapWorld: minHeadBodyGap, at: minHeadBodyAt,
    conservativeAabbExamples: broadphase, meaning: 'Finite samples and selected analytic witnesses only; AABB overlap is not actual penetration, absence is not continuous clearance.' },
  pending: M.knownConflicts, userReview: 'pending', artReview: 'pending', productionApproved: false };
console.log(JSON.stringify(result, null, 2)); process.exitCode = failures.length ? 2 : 0;
