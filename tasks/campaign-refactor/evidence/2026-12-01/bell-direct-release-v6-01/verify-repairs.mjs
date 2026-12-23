// Author-side bounded replay, independent of the sampler's collision diagnostics.
// Does not provide a continuous or whole-assembly collision certificate.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { compileBellCharacterProfile } from '../../../../../tools/lib/bell-character-profile.mjs';
import { compileBellDirectRelease, sampleBellDirectRelease } from '../../../../../tools/lib/bell-direct-release.mjs';

const root = fileURLToPath(new URL('../../../../../', import.meta.url));
const day = 'tasks/campaign-refactor/evidence/2026-12-01/', dir = day + 'bell-direct-release-v6-01/';
const read = path => JSON.parse(fs.readFileSync(root + path));
const hash = path => createHash('sha256').update(fs.readFileSync(root + path)).digest('hex');
const p = compileBellCharacterProfile(read(day + 'bell-character-profile-v6.json')), S = p.worldPerImage;
const W = a => [a[0] * S, a[1] * S, a[2]];
const line = c => c.from ? [W(c.from), W(c.to)] : c.lines[0].map(q => W([q.x, q.y, q.z]));
const sub = (a, b) => a.map((x, i) => x - b[i]);
const dot = (a, b) => a.reduce((n, x, i) => n + x * b[i], 0);
const clamp = t => Math.min(1, Math.max(0, t));
const at = (a, b, t) => a.map((x, i) => x + t * (b[i] - x));
const distance = (a, b) => Math.hypot(...sub(a, b));
function pointSegment(q, a, b) {
  const d = sub(b, a), dd = dot(d, d);
  return distance(q, at(a, b, dd ? clamp(dot(sub(q, a), d) / dd) : 0));
}
// Constrained closest parameters, including degenerate/parallel finite segments.
function segmentDistance(p1, q1, p2, q2) {
  const d1 = sub(q1, p1), d2 = sub(q2, p2), r = sub(p1, p2);
  const a = dot(d1, d1), e = dot(d2, d2), f = dot(d2, r);
  let s = 0, t = 0;
  if (a < 1e-18 && e < 1e-18) return distance(p1, p2);
  if (a < 1e-18) t = clamp(f / e);
  else {
    const c = dot(d1, r);
    if (e < 1e-18) s = clamp(-c / a);
    else {
      const b = dot(d1, d2), denominator = a * e - b * b;
      s = denominator > 1e-18 ? clamp((b * f - c * e) / denominator) : 0;
      t = (b * s + f) / e;
      if (t < 0) { t = 0; s = clamp(-c / a); }
      else if (t > 1) { t = 1; s = clamp((b - c) / a); }
    }
  }
  return distance(at(p1, q1, s), at(p2, q2, t));
}
assert.equal(segmentDistance([0, 0, 0], [2, 0, 0], [1, -1, 0], [1, 1, 0]), 0);
assert.equal(segmentDistance([0, 0, 0], [2, 0, 0], [0, 3, 0], [2, 3, 0]), 3);
assert.equal(segmentDistance([0, 0, 0], [0, 0, 0], [3, 0, 0], [3, 0, 0]), 3);
const intersection = (a, b) => {
  const min = a.min.map((x, i) => Math.max(x, b.min[i]));
  const max = a.max.map((x, i) => Math.min(x, b.max[i]));
  return min.every((x, i) => x < max[i] - 1e-9) ? { min, max } : null;
};
const cases = [
  ['before-link-fix', dir + '03-before-link-fix.json'],
  ['before-seat-plate-fix', dir + '04-before-seat-plate-fix.json'],
  ['current', day + 'direct-release-v6.json'],
];
const results = cases.map(([id, path]) => {
  const plan = read(path), study = compileBellDirectRelease(plan, p), initial = sampleBellDirectRelease(study, 0);
  let minimum = { gapWorld: Infinity }, sampleCount = 0;
  for (let t = 0; t <= study.durationMs; t += 5) {
    sampleCount++;
    const frame = sampleBellDirectRelease(study, t), link = frame.components.find(c => c.id === 'head-guide-link');
    for (const body of frame.character.components.filter(c => c.from)) {
      const gapWorld = segmentDistance(...line(body), ...line(link)) - body.radiusWorld - link.radiusWorld;
      if (gapWorld < minimum.gapWorld) minimum = { gapWorld, timeMs: t, body: body.id, mechanism: link.id };
    }
  }
  const plate = initial.supportComponents.find(c => c.id === 'foot-beam-neutral-reference');
  const seatLegIntersections = initial.staticComponents.filter(c => c.id.startsWith('v6-seat-leg')).flatMap(c => {
    const overlap = intersection(c.bounds, plate.bounds);
    return overlap ? [{ leg: c.id, plate: plate.id, overlap }] : [];
  });
  const witness = [4642.0819448056345, 2888.1782286075304, 284.0261102302993];
  const thigh = initial.character.components.find(c => c.id === 'upper-leg-1');
  const link = initial.components.find(c => c.id === 'head-guide-link');
  return { id, path, sha256: hash(path), sampleCount, stepMs: 5, minimumLinkBody: minimum, seatLegIntersections,
    originalIndependentWorldWitness: { point: witness, toThighCenterline: pointSegment(witness, ...line(thigh)), thighRadiusWorld: thigh.radiusWorld,
      toLinkCenterline: pointSegment(witness, ...line(link)), linkRadiusWorld: link.radiusWorld },
    footContact: initial.supportDiagnostics.feet,
    soleMarginsWorld: initial.character.feet.map(f => ({ id: f.id,
      xyMargins: [0, 1].map(i => [(f.bounds.min[i] - plate.bounds.min[i]) * S, (plate.bounds.max[i] - f.bounds.max[i]) * S]) })),
    seatContact: initial.supportDiagnostics.seat,
    inventory: { moving: initial.components.length, static: initial.staticComponents.length, support: initial.supportComponents.length, anatomy: initial.character.components.length },
    plateBounds: plate.bounds, headConnection: plan.assemblyPlan.mechanism.undergroove.headConnection };
});
assert.ok(results[0].minimumLinkBody.gapWorld < -.59);
assert.equal(results[0].seatLegIntersections.length, 2);
assert.ok(results[1].minimumLinkBody.gapWorld > 6.8);
assert.equal(results[1].seatLegIntersections.length, 2);
assert.ok(results[2].minimumLinkBody.gapWorld > 6.8);
assert.equal(results[2].seatLegIntersections.length, 0);
assert.ok(results[2].footContact.every(c => c.geometricContact));
assert.ok(results[2].seatContact.geometricContact);
const current = read(day + 'direct-release-v6.json');
for (const firstSwingEndMs of [undefined, 700, 1301, 2601]) {
  const bad = structuredClone(current);
  if (firstSwingEndMs === undefined) delete bad.firstSwingEndMs; else bad.firstSwingEndMs = firstSwingEndMs;
  assert.throws(() => compileBellDirectRelease(bad, p), /first swing end key/);
}
console.log(JSON.stringify({ schemaVersion: 1, recordedAt: new Date().toISOString(), result: 'PASS-bounded-repairs-replayed',
  sources: Object.fromEntries(['tools/lib/bell-character-profile.mjs', 'tools/lib/bell-direct-release.mjs',
    'tools/lib/bell-assembly-study.mjs', 'tools/lib/bell-mechanism-study.mjs', day + 'bell-character-profile-v6.json',
    dir + 'verify-repairs.mjs'].map(path => [path, hash(path)])), results,
  meanings: ['Old AABB-only author entries are upgraded to actual RED by the independent material witness, not erased.',
    'Current link/body finite distances do not certify every instant, all assembly self-contacts, or complete hand/handle intersection.',
    'Seat/sole and exact box nonpenetration are geometric checks only, not force/load approval.',
    'Old slot remains disconnected; no v5 full-flow closure or whole-story claim.'],
  userReview: 'pending', artReview: 'pending', productionApproved: false }, null, 2));
