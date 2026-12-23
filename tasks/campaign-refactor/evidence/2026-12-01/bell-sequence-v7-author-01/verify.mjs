import fs from 'node:fs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { compileBellCharacterProfile } from '../../../../../tools/lib/bell-character-profile.mjs';
import { compileBellSequenceV7, sampleBellSequenceV7 } from '../../../../../tools/lib/bell-sequence-v7.mjs';

const root = fileURLToPath(new URL('../../../../../', import.meta.url)), day = 'tasks/campaign-refactor/evidence/2026-12-01/';
const read = p => JSON.parse(fs.readFileSync(root + p));
const hash = p => createHash('sha256').update(fs.readFileSync(root + p)).digest('hex');
const plan = read(day + 'bell-sequence-v7.json'), base = read(day + 'direct-release-v6.json');
const profile = compileBellCharacterProfile(read(plan.profileSource.path));
const g = compileBellSequenceV7(plan, profile, base), S = g.worldPerImage, checks = [], failures = [];
const W = p => (p = Array.isArray(p) ? p : [p.x, p.y, p.z], [p[0] * S, p[1] * S, p[2]]);
const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a.reduce((n, v, i) => n + v * b[i], 0);
const at = (a, b, t) => a.map((x, i) => x + t * (b[i] - x)), clamp = t => Math.max(0, Math.min(1, t));
const dist = (a, b) => Math.hypot(...sub(a, b));
const line = c => c.from ? [W(c.from), W(c.to)] : c.lines[0].map(W);
const worldBox = b => ({ min: W(b.min), max: W(b.max) });
const near = (a, b, why = '', e = 1e-7) => assert.ok(Math.abs(a - b) < e, `${why} ${a} != ${b}`);
function check(id, fn) { try { fn(); checks.push({ id, pass: true }); } catch (e) { checks.push({ id, pass: false, message: e.message }); failures.push(id); } }
function segmentDistance(a, b, c, d) {
  const u = sub(b, a), v = sub(d, c), w = sub(a, c), A = dot(u, u), B = dot(u, v), C = dot(v, v), D = dot(u, w), F = dot(v, w);
  const pairs = [[0, C ? clamp(F / C) : 0], [1, C ? clamp((B + F) / C) : 0], [A ? clamp(-D / A) : 0, 0], [A ? clamp((B - D) / A) : 0, 1]];
  const det = A * C - B * B;
  if (det > 1e-12) { const s = (B * F - C * D) / det, t = (A * F - B * D) / det; if (s >= 0 && s <= 1 && t >= 0 && t <= 1) pairs.push([s, t]); }
  return Math.min(...pairs.map(([s, t]) => dist(at(a, b, s), at(c, d, t))));
}
const pointBox = (p, b) => Math.hypot(...p.map((x, i) => Math.max(0, b.min[i] - x, x - b.max[i])));
function segmentBox(a, b, box) {
  const v = sub(b, a), cuts = [0, 1];
  for (let i = 0; i < 3; i++) if (v[i]) for (const edge of [box.min[i], box.max[i]]) {
    const t = (edge - a[i]) / v[i]; if (t > 0 && t < 1) cuts.push(t);
  }
  cuts.sort((a, b) => a - b); let best = Infinity;
  for (let j = 1; j < cuts.length; j++) {
    const lo = cuts[j - 1], hi = cuts[j], mid = at(a, b, (lo + hi) / 2); let A = 0, B = 0;
    for (let i = 0; i < 3; i++) { const edge = mid[i] < box.min[i] ? box.min[i] : mid[i] > box.max[i] ? box.max[i] : null;
      if (edge !== null) { A += v[i] ** 2; B += v[i] * (a[i] - edge); } }
    for (const t of [lo, hi, ...(A ? [Math.max(lo, Math.min(hi, -B / A))] : [])]) best = Math.min(best, pointBox(at(a, b, t), box));
  }
  return best;
}
const overlap = (a, b) => a.min.every((x, i) => x < b.max[i] - 1e-8 && a.max[i] > b.min[i] + 1e-8);
const times = [...new Set([...Array.from({ length: 451 }, (_, i) => i * 20), ...plan.motion.keyframes.map(k => k.timeMs), ...plan.phases.flatMap(k => [k.fromMs, k.toMs])])].sort((a, b) => a - b);
const frames = times.map(t => sampleBellSequenceV7(g, t));
let hits = [], broadphase = [], minima = { headBody: { gap: Infinity }, linkBody: { gap: Infinity } }, ownHandleContacts = 0;
const hit = x => { if (hits.length < 50) hits.push(x); };
check('source raw byte bindings and unchanged old files', () => { for (const b of [plan.profileSource, plan.baseSource, ...plan.sourceBindings]) assert.equal(hash(b.path), b.sha256); });
check('finite fixed bones and actual seat/foot support throughout pressure and latch', () => {
  for (const f of frames) {
    assert.ok(f.character.targetsReachable, 't' + f.timeMs); assert.ok(f.supportDiagnostics.seat.geometricContact);
    assert.ok(f.supportDiagnostics.feet.every(x => x.geometricContact));
    for (const l of f.character.limbs) { near(dist(W(l.start), W(l.middle)), l.lengthsWorld[0]); near(dist(W(l.middle), W(l.end)), l.lengthsWorld[1]); }
    near((f.character.movementEnvelope.max[0] - f.character.movementEnvelope.min[0]) * S, 40);
    near(f.motion.pivot.z, f.plate.camPivotZWorld, `cam t${f.timeMs}`);
    assert.ok(f.plate.bottomZWorld >= 240 - 1e-8);
  }
});
check('three same-head swings: angular reversals, faster return, lower third at shared crossing', () => {
  const atT = t => sampleBellSequenceV7(g, t);
  assert.equal(atT(0).motion.head.z, atT(800).motion.head.z);
  assert.equal(atT(2400).motion.angleDegrees, 32); assert.equal(atT(3200).motion.angleDegrees, -20); assert.equal(atT(4700).motion.angleDegrees, 32);
  const peak = (a, b) => 1.5 * Math.abs(atT(b).motion.angleDegrees - atT(a).motion.angleDegrees) / ((b - a) / 1000);
  near(peak(800, 2400), 60); near(peak(2400, 3200), 97.5); assert.ok(peak(2400, 3200) > peak(800, 2400));
  let lo = 3500, hi = 4700; for (let i = 0; i < 60; i++) { const mid = (lo + hi) / 2; if (atT(mid).motion.angleDegrees < 0) lo = mid; else hi = mid; }
  const third = atT((lo + hi) / 2); near(third.motion.head.y, 607); near(third.motion.head.z, 268); near(atT(1600).motion.head.z - third.motion.head.z, 12);
  minima.thirdCrossing = { timeMs: third.timeMs, head: third.motion.head, plateDepth: third.plate.actualDepthWorld };
});
check('all v6 IDs remain and one new sheath remains present before/during/after insertion', () => {
  const wanted = [...g.template.components, ...g.template.staticComponents, ...g.template.supportComponents].map(c => c.id).sort();
  for (const f of frames) {
    const parts = [...f.components, ...f.staticComponents, ...f.supportComponents];
    assert.equal(new Set(parts.map(c => c.id)).size, parts.length);
    assert.deepEqual(parts.filter(c => !['v7-retained-sheath', 'v7-sheath-rest'].includes(c.id)).map(c => c.id).sort(), wanted);
    for (const c of parts) assert.ok(c.bounds.min.every((v, i) => Number.isFinite(v) && Number.isFinite(c.bounds.max[i]) && v <= c.bounds.max[i]));
  }
});
check('exact finite body/head/rope/link/static box counterexample scan', () => {
  for (const f of frames) {
    const body = f.character.components.filter(c => c.from), tubes = f.components.filter(c => ['capsule', 'capsule-bound'].includes(c.shape));
    const boxes = [...f.staticComponents, ...f.supportComponents].filter(c => ['box', 'box-with-bore'].includes(c.shape));
    for (const c of body) {
      const H = W(f.motion.head), gap = segmentDistance(H, H, ...line(c)) - 20 - c.radiusWorld;
      if (gap < minima.headBody.gap) minima.headBody = { gap, timeMs: f.timeMs, body: c.id };
      if (gap < -1e-6) hit({ type: 'head/body', t: f.timeMs, body: c.id, gap });
      for (const m of tubes) {
        const gap = segmentDistance(...line(c), ...line(m)) - c.radiusWorld - m.radiusWorld;
        if (m.id === 'head-guide-link' && gap < minima.linkBody.gap) minima.linkBody = { gap, timeMs: f.timeMs, body: c.id };
        if (gap < -1e-6) {
          const side = /^(hand|forearm)-([01])$/.exec(c.id)?.[2];
          if (side !== undefined && m.id === 'permanent-handle-' + side) { ownHandleContacts++; continue; }
          hit({ type: 'body/tube', t: f.timeMs, body: c.id, other: m.id, gap });
        }
      }
      for (const b of boxes) { const gap = segmentBox(...line(c), worldBox(b.bounds)) - c.radiusWorld;
        if (gap < -1e-6) hit({ type: b.shape === 'box' ? 'body/exactBox' : 'body/boreBoxOuterOnly', t: f.timeMs, body: c.id, other: b.id, gap }); }
    }
    for (const m of tubes.filter(c => c.id !== 'v7-retained-sheath')) for (const b of boxes) {
      const gap = segmentBox(...line(m), worldBox(b.bounds)) - m.radiusWorld;
      if (gap < -1e-6) hit({ type: b.shape === 'box' ? 'tube/exactBox' : 'tube/boreBoxOuterOnly', t: f.timeMs, other: m.id, box: b.id, gap });
    }
    for (const b of boxes) { const gap = pointBox(W(f.motion.head), worldBox(b.bounds)) - 20;
      if (gap < -1e-6) hit({ type: 'head/box', t: f.timeMs, other: b.id, gap }); }
  }
  assert.equal(hits.length, 0, JSON.stringify(hits.slice(0, 12)));
});
check('new full44 player active path supported by original half deck and conservative solids clear', () => {
  const issues = [];
  for (const f of frames.filter(x => x.player.active)) {
    const b = f.player.bounds;
    near((b.max[0] - b.min[0]) * S, 44); near((b.max[1] - b.min[1]) * S, 44);
    assert.ok(b.min[0] >= 910 && b.max[0] <= 984 && b.min[1] >= 540 && b.max[1] <= 608);
    assert.equal(overlap(b, f.character.movementEnvelope), false, 'player vs full40NPC');
    for (const c of [...f.components, ...f.staticComponents, ...f.supportComponents]) if (overlap(b, c.bounds)) {
      if (issues.length < 20) issues.push({ timeMs: f.timeMs, other: c.id, shape: c.shape });
    }
  }
  broadphase = issues; assert.equal(issues.length, 0, JSON.stringify(issues));
});
check('new same-plate bore and permanent full sheath; real slack .4 clamps actual stroke', () => {
  for (const f of frames) {
    const tool = f.slot.sheath; near(dist(W(tool.from), W(tool.to)), 44);
    for (const solid of [f.slot.receiver, f.supportComponents.find(c => c.id === f.plate.componentId)]) {
      if (!overlap(tool.bounds, solid.bounds)) continue;
      const clearance = solid.bore.radiusWorld - (Math.hypot((tool.grip[1] - solid.bore.centerYZ[0]) * S, tool.grip[2] - solid.bore.centerYZ[1]) + tool.radiusWorld);
      assert.ok(clearance >= -1e-7, `bore cross-section t${f.timeMs}`);
      assert.ok(Math.max(tool.bounds.min[0], solid.bounds.min[0]) >= solid.bore.xRange[0] - 1e-7);
      assert.ok(Math.min(tool.bounds.max[0], solid.bounds.max[0]) <= solid.bore.xRange[1] + 1e-7);
    }
    for (const solid of [...f.staticComponents, ...f.supportComponents].filter(c => c.shape === 'box')) {
      const gap = segmentBox(...line(tool), worldBox(solid.bounds)) - tool.radiusWorld;
      assert.ok(gap >= -1e-7, `${solid.id}/sheath t${f.timeMs}: ${gap}`);
    }
  }
  const stop = sampleBellSequenceV7(g, 8000);
  assert.equal(stop.plate.desiredDepthWorld, 2); assert.equal(stop.plate.actualDepthWorld, .4); assert.equal(stop.plate.blocked, true);
  near(stop.plate.bore.centerYZ[1] + plan.slot.bore.radiusWorld, stop.slot.sheath.grip[2] + 1, 'real top contact');
  assert.equal(sampleBellSequenceV7(g, 9000).slot.retained, true);
  const rest = stop.slot.rest;
  near(segmentBox(...line(stop.slot.sheath), worldBox(rest.bounds)) - 1, 0, 'actual rest/shaft tangent');
  // Retain the independent two-hole counterexample; new solid support blocks it.
  near(Math.abs(245.6 - 246) + 1, 1.4); near(Math.abs(245.6 - 245.2) + 1, 1.4);
  const shiftedLine = line(stop.slot.sheath).map(p => [p[0], p[1], p[2] - .4]);
  near(segmentBox(...shiftedLine, worldBox(rest.bounds)) - 1, -.4, 'independent downshift now penetrates real rest');
});
check('all phase/key boundaries continuous for head, joints, plate, sheath and component bounds', () => {
  for (const t of [...new Set([...plan.motion.keyframes, ...plan.plate.pressureKeys].map(k => k.timeMs).concat(plan.phases.map(p => p.fromMs)))]) {
    const a = sampleBellSequenceV7(g, t - .0001), b = sampleBellSequenceV7(g, t + .0001);
    assert.ok(dist(W(a.motion.head), W(b.motion.head)) < .01);
    for (const id of Object.keys(a.character.joints)) assert.ok(dist(W(a.character.joints[id]), W(b.character.joints[id])) < .01);
    for (const group of ['components', 'staticComponents', 'supportComponents']) for (let i = 0; i < a[group].length; i++) for (const end of ['min', 'max']) {
      assert.ok(dist(W(a[group][i].bounds[end]), W(b[group][i].bounds[end])) < .01, a[group][i].id);
    }
  }
});
check('invalid finite/status/pressure/slot inputs rejected, no source mutation or clock', () => {
  const before = JSON.stringify([plan, base]);
  for (const t of [NaN, Infinity, -Infinity]) assert.throws(() => sampleBellSequenceV7(g, t));
  for (const mutate of [p => p.productionApproved = true, p => p.plate.pressureKeys[2].depthWorld = 5,
    p => p.slot.latchCompressionWorld = 0, p => p.player.fullSizeWorld = 40, p => delete p.slot.rest,
    p => p.slot.rest.zWorld[1] = 244.6]) {
    const p = structuredClone(plan); mutate(p); assert.throws(() => compileBellSequenceV7(p, profile, base));
  }
  assert.deepEqual(sampleBellSequenceV7(g, 7700), sampleBellSequenceV7(g, 7700));
  assert.equal(JSON.stringify([plan, base]), before);
});
const oldLoweredGuide = { status: 'retained-geometric-RED', description: 'Copying old guideR169..173 at new pivot408 puts real band inside original floor slab.',
  pointImageWorld: [943.6, 607 + 171 * Math.sin(.01 * Math.PI / 180) / S, 408 - 171 * Math.cos(.01 * Math.PI / 180)],
  originalFloorBounds: { min: [910, 540, 228], max: [984, 608, 240] }, originalBand:[169,173], newOuterBand:[157,161], newMinimumZ:247 };
console.log(JSON.stringify({ recordedAt: new Date().toISOString(), passed: checks.filter(x => x.pass).length, failed: failures.length,
  checks, sampleStepMs:20, sampleCount:frames.length, minima, exactOrOuterHits:hits, playerConservativeHits:broadphase,
  ownHandleContactsNotCertified:ownHandleContacts, oldLoweredGuide,
  sourceHashes:Object.fromEntries(['tools/lib/bell-sequence-v7.mjs',day+'bell-sequence-v7.json',plan.profileSource.path,plan.baseSource.path].map(p=>[p,hash(p)])),
  selected:frames.filter(f=>[0,800,1600,2400,3200,3500,4700,5500,6400,7300,8000,9000].includes(f.timeMs)).map(f=>({timeMs:f.timeMs,phase:f.phase,head:f.motion.head,plate:f.plate,slot:f.slot.state,feet:f.supportDiagnostics.feet,player:f.player})),
  limits:['Finite author samples, not independent or continuous clearance.','Own-handle contact counts are not full intersection certification.','Player envelope and scripted tool lack a finite player hand reach model.','No physics/art/production/full-story approval.'],productionApproved:false,userReview:'pending',artReview:'pending'},null,2));
process.exitCode=failures.length?1:0;
