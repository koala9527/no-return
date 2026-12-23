import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const prefix = 'tasks/campaign-refactor/evidence/2026-11-28/';
const oldBytes = await readFile(prefix + 'blood-night-v11-layout-review.json');
const newBytes = await readFile(prefix + 'blood-night-v11-layout-review-r2.json');
const before = JSON.parse(oldBytes);
const after = JSON.parse(newBytes);
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
assert.equal(after.supersedes.jsonSha256, hash(oldBytes));
assert.equal(after.sha256, hash(await readFile(after.source)));
assert.equal(after.revision, 2);
for (const key of ['source', 'sha256', 'width', 'height', 'status', 'userReview', 'artReview', 'productionApproved',
  'coordinateSystem', 'interpretation', 'mainRoutes', 'branchRoutes', 'routeGaps', 'mainSequence', 'checkpoints']) assert.deepEqual(after[key], before[key], key);
assert.equal(after.productionApproved, false);
const a = before.arenas.find(a => a.id === 'arena-temple').geometry.points;
const b = after.arenas.find(a => a.id === 'arena-temple').geometry.points;
assert.deepEqual(after.arenas.filter(a => a.id !== 'arena-temple'), before.arenas.filter(a => a.id !== 'arena-temple'));
const inside = (points, x, y) => {
  let result = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [xi, yi] = points[i], [xj, yj] = points[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) result = !result;
  }
  return result;
};
assert(inside(a, 500, 447)); assert.equal(inside(b, 500, 447), false);
let added = 0, removed = 0;
for (let y = 0; y < after.height; y++) for (let x = 0; x < after.width; x++) {
  const was = inside(a, x + 0.5, y + 0.5), now = inside(b, x + 0.5, y + 0.5);
  if (now && !was) added++;
  if (was && !now) { removed++; assert(x >= 494 && x < 576 && y >= 435 && y < 451); }
}
assert.equal(added, 0); assert.equal(removed, 1312);
const report = { date: '2026-11-29', kind: 'layout-draft-local-correction-only', status: 'PASS',
  inputHashes: { original: hash(oldBytes), r2: hash(newBytes), sourceImage: after.sha256 },
  defectWitness: { point: [500, 447], originalInside: true, r2Inside: false },
  pixelCenterSetDifference: { added, removed, removedWithin: [494, 435, 82, 16] },
  otherArenasAndRoutesUnchanged: true, unresolvedGapsRetained: after.routeGaps.map(g => ({ id: g.id, polyline: g.polyline, status: g.status })),
  productionApproved: false, limitation: 'Checks draft geometry only. No physical clearance, full image segmentation, collision, spawn or runtime claim.' };
await writeFile('tasks/campaign-refactor/evidence/2026-11-29/layout-r2-verification.json', JSON.stringify(report, null, 2) + '\n', { flag: 'wx' });
console.log(JSON.stringify({ status: 'PASS', added, removed, productionApproved: false }));
