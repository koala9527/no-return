import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import sharp from 'sharp';

const evidence = dirname(fileURLToPath(import.meta.url));
const root = resolve(evidence, '../../../../..');
const run = resolve(evidence, process.argv[2] ?? 'run-tFfRmF');
assert.equal(dirname(run), evidence, 'Verify only a direct audit run child');
const json = async name => JSON.parse(await readFile(join(run, name), 'utf8'));
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const a = await json('audit.json'), groups = await json('group-counts.json'), tiles = await json('tile-counts.json');
const distributions = await json('coordinate-distributions.json');
const { auditContainsPixel } = await import(pathToFileURL(join(run, 'campaign-occlusion.audit-runtime.mjs')).href);
const layout = JSON.parse(await readFile(join(root, a.layout.path), 'utf8'));
const scaled = layout.occlusionGroups.map(g => ({ ...g, polygon: g.polygon.map(([x, y]) => [x * 4, y * 4]) }));
const maskPath = join(root, 'design/validation/ink-maps-2026-11-20/candidates-2026-11-21/01-blood-night_x4-occlusion-candidate.png');
const decoded = await sharp(await readFile(maskPath)).toColourspace('b-w').raw().toBuffer({ resolveWithObject: true });
assert.equal(decoded.info.channels, 1);
const sum = values => values.reduce((s, x) => s + x, 0);
const tally = {};
for (const name of ['unassignedWhite', 'duplicateWhite', 'blackInsidePolygons']) {
  const { points } = await json(`${name}-coordinates.json`), d = distributions[name];
  assert.equal(points.length, d.count);
  assert.equal(new Set(points.map(p => `${p.x},${p.y}`)).size, points.length);
  assert.equal(sum(Object.values(d.rows)), points.length);
  assert.equal(sum(Object.values(d.columns)), points.length);
  assert.equal(sum(Object.values(d.phaseModulo4)), points.length);
  assert.equal(sum(d.runLengthRows.map(r => r.xEndInclusive - r.xStart + 1)), points.length);
  assert.equal(sum(d.connectedComponents8.map(c => c.count)), points.length);
  if (d.distancePixels) assert.equal(sum(Object.values(d.distancePixels.histogram)), points.length);
  for (const p of points) {
    const owners = scaled.filter(g => auditContainsPixel(g.polygon, p.x + .5, p.y + .5)).map(g => g.id);
    assert.deepEqual(owners, p.groupIds);
    assert.equal(decoded.data[p.y * 4096 + p.x], name === 'blackInsidePolygons' ? 0 : 255);
    if (name === 'unassignedWhite') assert.equal(owners.length, 0);
    if (name === 'duplicateWhite') assert(owners.length > 1);
    if (name === 'blackInsidePolygons') assert(owners.length > 0);
  }
  tally[name] = { coordinateCount: points.length, exactBoundaryDistanceZero: points.filter(p => p.nearestEdge.distance === 0).length,
    maxDistancePoint: points.length ? points.reduce((best, p) => p.nearestEdge.distance > best.nearestEdge.distance ? p : best) : null };
}
assert.equal(sum(tiles.map(t => t.whitePixels)), a.totals.whitePixels);
assert.equal(sum(tiles.map(t => t.singleOwnerWhitePixels)), a.totals.singleOwnerWhitePixels);
assert.equal(sum(tiles.map(t => t.unassignedWhite.count)), a.totals.unassignedWhitePixels);
assert.equal(sum(groups.map(g => g.unassignedFromNativeOwner.count)), a.totals.unassignedWhitePixels);
assert.equal(sum(groups.map(g => g.exclusivelyOwnedWhitePixels)), a.totals.singleOwnerWhitePixels);
assert.equal(sum(groups.map(g => g.blackPixelsInsidePolygon)), a.totals.blackPixelsInsidePolygons);
assert.equal(sum(groups.map(g => g.polygonCenterPixels)), a.totals.polygonCenterPixels);
for (const g of groups) {
  assert.equal(g.nativeWhitePixels * 16, g.copiedWhiteFromNativeOwner);
  assert.equal(g.copiedWhiteFromNativeOwner, g.exclusivelyOwnedWhitePixels + g.unassignedFromNativeOwner.count);
  assert.equal(g.polygonCenterPixels, g.exclusivelyOwnedWhitePixels + g.blackPixelsInsidePolygon);
  assert.equal(sum(Object.values(g.perTile).map(v => v.whiteMemberships)), g.whiteMemberships);
}
const inputs = await json('input-hashes.json');
for (const entry of inputs) assert.equal(hash(await readFile(join(root, entry.path))), entry.sha256, entry.path);
const raw = (await json('raw-extractor-results.json')).results;
assert.equal(raw.filter(r => r.status === 'FAIL').length, 8);
for (const r of raw.filter(r => r.status === 'FAIL')) {
  const [_, x, y] = /Unassigned white pixel \((\d+), (\d+)\)/.exec(r.error);
  assert(distributions.unassignedWhite.rows[y]);
  assert.equal(auditContainsPixel(scaled[0].polygon, -1, -1), false);
  assert.equal(scaled.filter(g => auditContainsPixel(g.polygon, +x + .5, +y + .5)).length, 0);
}
const result = { status: 'PASS', meaning: 'audit evidence self-consistency and raw-source verification only',
  assertions: ['coordinate uniqueness', 'all anomalous coordinates reclassified by actual runtime predicate', 'mask values re-read',
    'row/column/phase/RLE/component histograms reconcile', 'tile/group totals reconcile', '40 input hashes unchanged',
    'eight raw extractor errors match actual unassigned pixels'], inputsRehashed: inputs.length, tally,
  originalSourceUnchanged: true, browserRun: false, outputImagesCreated: 0 };
await writeFile(join(run, 'cross-check.json'), `${JSON.stringify(result, null, 2)}\n`, { flag: 'wx' });
console.log(JSON.stringify({ status: result.status, inputFiles: inputs.length, counts: Object.fromEntries(Object.entries(tally).map(([k,v])=>[k,{count:v.coordinateCount,boundary:v.exactBoundaryDistanceZero,maxDistance:v.maxDistancePoint?.nearestEdge.distance}])) }));
