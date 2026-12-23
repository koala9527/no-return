import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { sampleStretcherRoute } from '../../../../tools/lib/stretcher-route-study.mjs';

// Post-freeze inspection only. Never rebuild or rewrite the plan/module.
const dir = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(dir, '../../../..');
const relative = name => path.relative(root, path.join(dir, name)).replaceAll('\\', '/');
const read = name => fs.readFileSync(path.join(root, name));
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const load = name => JSON.parse(read(relative(name)));
const frozen = [
  { path: relative('exterior-rescue-v3.json'), sha256: '9196654d9ac89faf7f63235f6389b13798b6f1658647f5a8f91a756ea6c0985e' },
  { path: 'tools/lib/stretcher-route-study.mjs', sha256: '4481d549dc5e073ce114ffc3c2bbf368d5b89252478994013a90e83c489909c6' },
];
for (const binding of frozen) assert.equal(sha(read(binding.path)), binding.sha256);
const p = load('exterior-rescue-v3.json');
const v1 = load('exterior-route-v1.json');
const v2 = load('exterior-route-v2-proposal.json');
const run = load('exterior-rescue-v3-run-002.json');
const inputBindings = p.sourceBindings.map(binding => {
  const actualSha256 = sha(read(binding.path));
  assert.equal(actualSha256, binding.sha256, binding.path);
  return { ...binding, actualSha256, matches: true };
});
assert.equal(sha(read(relative('exterior-rescue-v3-run-002-plan.json'))), frozen[0].sha256);
assert.equal(sha(read(relative('exterior-rescue-v3-run-002-module.mjs'))), frozen[1].sha256);

const old = v1.proposal.units[0].layers[0];
const delta = {};
for (const kind of ['floors', 'obstacles']) {
  const current = new Map(p.ground[kind].map(item => [item.id, item]));
  assert.equal(current.size, p.ground[kind].length, `unique ${kind} IDs`);
  for (const item of old[kind]) assert.deepEqual(current.get(item.id), item, `inherited ${item.id}`);
  const oldIds = new Set(old[kind].map(item => item.id));
  delta[kind] = p.ground[kind].filter(item => !oldIds.has(item.id));
  for (const item of delta[kind]) assert.ok(item.id && item.basis, `missing new-item provenance: ${item.id}`);
}
assert.equal(delta.floors.length, 21);
assert.equal(delta.obstacles.length, 3);
assert.deepEqual(p.additions.removeObstacleIds, []);
const rock = p.ground.obstacles.find(item => item.id === 'ex-archive-south-rocks');
const platform = p.ground.floors.find(item => item.id === 'rescue-turn-platform-7');
assert.deepEqual(rock.bounds, [254, 712, 134, 65]);
assert.deepEqual(platform.bounds, [392, 726, 44, 44]);

const baseline = structuredClone(p);
baseline.ground.floors = structuredClone(old.floors);
const turn = p.timeline.find(phase => phase.id === 'turn-7');
const timeMs = turn.startMs + turn.durationMs / 2;
const red = sampleStretcherRoute(baseline, timeMs);
const green = sampleStretcherRoute(p, timeMs);
assert.deepEqual(red.center, [414, 748]);
assert.equal(red.angleDegrees, 45);
assert.equal(red.legal, false);
assert.equal(green.legal, true);
const savedV2Red = v2.retainedRed.find(item => item.id === 'RED-stretcher-turn');
assert.deepEqual(savedV2Red.corner, red.center);
// The nominal envelope is unchanged even though the two carrier roots changed.
for (const point of savedV2Red.polygon) {
  assert.ok(red.transportEnvelope.polygon.some(other => Math.hypot(point[0] - other[0], point[1] - other[1]) < 1e-9));
}

assert.equal(run.result.clear, true);
assert.equal(run.result.failures.length, 0);
assert.equal(run.result.certificates.length, p.timeline.length);
let endMs = 0;
const phases = p.timeline.map((phase, i) => {
  assert.equal(phase.startMs, endMs);
  if (i) {
    assert.deepEqual(phase.fromCenter, p.timeline[i - 1].toCenter);
    assert.equal(phase.fromAngle, p.timeline[i - 1].toAngle);
  }
  endMs += phase.durationMs;
  const certificate = run.result.certificates[i];
  assert.equal(certificate.phaseId, phase.id);
  assert.equal(certificate.clear, true);
  // Every successful recursive tree splits into exactly two children.
  const acceptedLeaves = (certificate.intervals + 1) / 2;
  assert.ok(Number.isInteger(acceptedLeaves));
  return { id: phase.id, startMs: phase.startMs, endMs, evaluatedIntervals: certificate.intervals, acceptedLeaves, method: certificate.method };
});
assert.equal(endMs, p.durationMs);
assert.equal(phases.reduce((sum, item) => sum + item.evaluatedIntervals, 0), run.result.intervals);

const record = {
  createdAt: new Date().toISOString(),
  scope: 'post-freeze CLI proof/provenance review; no new animation or dynamics',
  status: 'PASS-FROZEN-CANDIDATE-REVIEW',
  frozen, inputBindings,
  inheritedGeometry: { floors: old.floors.length, obstacles: old.obstacles.length, byteEquivalentObjects: true, removedObstacleIds: [] },
  groundDelta: delta,
  branchCovers: { items: p.additions.branchCovers, meaning: 'Only proposed covered support surfaces; not constructed waterworks or approved source art. Remaining uncovered water stays blocked.' },
  old414748: {
    originalV2Witness: savedV2Red,
    controlledComparison: 'Same new carrier geometry and obstacles, only substitute frozen v1 floors; old nominal180x44 witness matches v2.',
    timeMs, red, green,
    platform, preservedRock: rock,
    platformToRockGapImage: platform.bounds[0] - (rock.bounds[0] + rock.bounds[2]),
  },
  coverage: {
    durationMs: p.durationMs, phases, timelineGapCount: 0,
    evaluatedIntervals: run.result.intervals,
    acceptedLeafIntervals: phases.reduce((sum, item) => sum + item.acceptedLeaves, 0),
    countingNote: '143 includes parent/subdivision checks; 86 accepted leaves cover the29 phases. Leaf count derived from successful binary trees; no sampled-pose proof substituted.',
  },
  retainedFailures: { oldSupportWitnessRecords: run.redOldSupport.failures.length, behavioralRedFailedTests: 2, behavioralRedRootCauses: 1, cacheRootCause: 'identity-only cache ignored newly inserted obstacles; final cache binds serialized content' },
  numericalBoundary: 'IEEE754/SAT EPS1e-9; strict positive-overlap semantics. Frozen candidate only, not arbitrary malformed/extreme input certification.',
  productionApproved: false, userReview: 'pending', artReview: 'pending', physicsVerified: false,
};
fs.writeFileSync(path.join(dir, 'exterior-rescue-v3-proof-review.json'), JSON.stringify(record, null, 2) + '\n', { flag: 'wx' });
console.log(JSON.stringify({ status: record.status, newFloors: delta.floors.length, newObstacles: delta.obstacles.length, turnRed: red.legal, turnGreen: green.legal, evaluatedIntervals: record.coverage.evaluatedIntervals, acceptedLeaves: record.coverage.acceptedLeafIntervals, hashesUnchanged: true }, null, 2));
