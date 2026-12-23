import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import sharp from 'sharp';

const root = new URL('../../../../', import.meta.url);
const rel = path => new URL(path, root);
const reviewPath = rel('tasks/campaign-refactor/evidence/2026-11-28/blood-night-v11-layout-review.json');
const review = JSON.parse(await readFile(reviewPath, 'utf8'));
const imageBytes = await readFile(rel(review.source));
const imageMeta = await sharp(imageBytes).metadata();
const sha256 = createHash('sha256').update(imageBytes).digest('hex');
assert.equal(review.chapterId, '01');
assert.equal(review.status, 'proposal-not-approved');
assert.equal(review.userReview, 'pending');
assert.equal(review.artReview, 'pending');
assert.equal(review.productionApproved, false);
assert.equal(review.sha256, sha256);
assert.equal(review.width, imageMeta.width);
assert.equal(review.height, imageMeta.height);
assert.equal(imageMeta.width, 1254);
assert.equal(imageMeta.height, 1254);
assert.equal(review.coordinateSystem.worldTransform, null);
assert.equal(review.interpretation.collisionVerified, false);
assert.equal(review.interpretation.spawnVerified, false);
assert.equal(review.interpretation.runtimeVerified, false);
assert.equal(review.interpretation.worldScaleVerified, false);
assert.equal(review.interpretation.humanApprovalInferred, false);

const point = value => Array.isArray(value) && value.length === 2 && value.every(Number.isInteger);
const inBounds = ([x, y]) => x >= 0 && y >= 0 && x <= review.width && y <= review.height;
const checkPoints = points => { for (const p of points) { assert(point(p), `invalid point ${JSON.stringify(p)}`); assert(inBounds(p), `out-of-bounds point ${JSON.stringify(p)}`); } };
const checkPolyline = line => { assert(Array.isArray(line) && line.length >= 2); checkPoints(line); };
for (const arena of review.arenas) {
  assert.equal(arena.geometryStatus, 'proposal-not-approved');
  assert.equal(arena.encounterFeasibility, 'ambiguous');
  if (arena.geometry.type === 'polygon') checkPoints(arena.geometry.points);
  else { assert.equal(arena.geometry.type, 'bbox'); const [x, y, w, h] = arena.geometry.bbox; assert([x, y, w, h].every(Number.isInteger)); assert(x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= review.width && y + h <= review.height); }
}
for (const route of [...review.mainRoutes, ...review.branchRoutes]) {
  checkPolyline(route.polyline);
  assert.equal(route.clearanceStatus, 'ambiguous');
}
for (const gap of review.routeGaps) {
  assert.equal(gap.status, 'ambiguous');
  assert.equal(gap.polyline, null);
  checkPoints([gap.endpointBefore, gap.endpointAfter]);
}
for (const checkpoint of review.checkpoints) {
  assert.equal(checkpoint.status, 'ambiguous');
  checkPoints([checkpoint.point]);
}
for (const step of review.mainSequence) {
  if (step.gapId) assert.equal(step.status, 'ambiguous');
}
assert.equal(review.mainSequence.some(step => step.gapId === 'gap-gate-south'), true);
assert.equal(review.mainSequence.some(step => step.gapId === 'gap-gate-north'), true);
assert.equal(review.interpretation.routeCompleteness, 'ambiguous');

const report = {
  kind: 'blood-night-v11-layout-review-structural-verification',
  status: 'PASS',
  source: review.source,
  sha256,
  width: review.width,
  height: review.height,
  counts: { arenas: review.arenas.length, mainRoutes: review.mainRoutes.length, branchRoutes: review.branchRoutes.length,
    routeGaps: review.routeGaps.length, checkpoints: review.checkpoints.length, mainSequence: review.mainSequence.length },
  checks: [
    'source hash and dimensions match the bound v11 image',
    'all arena geometries and route/checkpoint points are integer image coordinates in bounds',
    'all route clearances, arena feasibility and checkpoints remain ambiguous',
    'gate gaps retain null polylines and ambiguous sequence steps',
    'no world transform, collision, spawn, runtime or human approval is asserted'
  ],
  note: 'Structural and coordinate validation only; this does not prove visual non-intersection, navigation, collision, spawn, gameplay or M01 acceptance.'
};
const output = rel('tasks/campaign-refactor/evidence/2026-11-28/blood-night-v11-layout-verification.json');
await writeFile(output, JSON.stringify(report, null, 2) + '\n', { flag: 'wx' });
console.log(JSON.stringify({ status: report.status, counts: report.counts, productionApproved: false }));
