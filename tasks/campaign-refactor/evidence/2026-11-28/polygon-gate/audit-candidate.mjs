// Read-only technical audit. Stdout is JSON. Exit 1 means invalid original
// pixel ownership, even when the expected historical 1,228-pixel gap reproduces.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import sharp from 'sharp';
import ts from 'typescript';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../../../..');
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const layoutPath = 'design/validation/ink-maps-2026-11-20/chapter-one-layout.json';
const maskPath = 'design/validation/ink-maps-2026-11-20/candidates-2026-11-21/01-blood-night_x4-occlusion-candidate.png';
const manifestPath = 'design/validation/ink-maps-2026-11-20/candidates-2026-11-21/chapter-one-4096-tiles/manifest.json';
const runtimePath = 'src/gameplay/level/campaign-occlusion.ts';
const sources = [];
async function source(path) {
  const bytes = await readFile(resolve(root, path));
  sources.push({ path, sha256: hash(bytes), bytes: bytes.length });
  return bytes;
}
const { analyzePolygonMaskOwnership } = await import(pathToFileURL(resolve(root, 'tools/campaign-production-gate.mjs')).href);
const { verifyMap } = await import(pathToFileURL(resolve(root, 'tools/map-pipeline.mjs')).href);
const layout = JSON.parse((await source(layoutPath)).toString('utf8'));
const manifest = JSON.parse((await source(manifestPath)).toString('utf8'));
const maskBytes = await source(maskPath);
const runtimeSource = (await source(runtimePath)).toString('utf8');
// Add an export only to the in-memory compiled module, never to src. This calls
// the actual runtime function; it is not a second copy of its ray-crossing code.
const compiled = ts.transpileModule(`${runtimeSource}\nexport { containsPixel as auditContainsPixel };\n`, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 },
}).outputText;
const runtime = await import(`data:text/javascript;base64,${Buffer.from(compiled).toString('base64')}`);
const { data, info } = await sharp(maskBytes).toColourspace('srgb').ensureAlpha().raw().toBuffer({ resolveWithObject: true });
assert.equal(info.width, 4096); assert.equal(info.height, 4096);
assert.deepEqual(manifest.worldBounds, { x: 0, width: 8192, height: 8192, y: 0 });
const pixels = Buffer.alloc(info.width * info.height);
for (let i = 0; i < pixels.length; i++) {
  const offset = i * 4, value = data[offset];
  assert.ok((value === 0 || value === 255) && data[offset + 1] === value && data[offset + 2] === value && data[offset + 3] === 255);
  pixels[i] = value;
}
const decodedBefore = hash(pixels);
const scale = info.width / layout.sourcePixels.width;
assert.equal(scale, 4); assert.equal(info.height / layout.sourcePixels.height, scale);
const groups = layout.occlusionGroups.map(group => ({ id: group.id,
  polygon: group.polygon.map(([x,y]) => [x * scale, y * scale]), depthAnchorY: group.depthAnchorY * scale }));
const mask = { width: info.width, height: info.height, pixels };
const result = analyzePolygonMaskOwnership(mask, groups);
const oracle = { whitePixels: 0, unassignedWhitePixels: 0, multiplyAssignedWhitePixels: 0,
  groupWhitePixels: Object.fromEntries(groups.map(g => [g.id, 0])) };
for (let i = 0; i < pixels.length; i++) {
  if (pixels[i] !== 255) continue;
  oracle.whitePixels++;
  const x = i % info.width + 0.5, y = Math.floor(i / info.width) + 0.5;
  const owners = groups.filter(group => runtime.auditContainsPixel(group.polygon, x, y));
  if (owners.length === 0) oracle.unassignedWhitePixels++;
  if (owners.length > 1) oracle.multiplyAssignedWhitePixels++;
  for (const group of owners) oracle.groupWhitePixels[group.id]++;
}
for (const key of Object.keys(oracle)) assert.deepEqual(result[key], oracle[key], `Gate/runtime mismatch: ${key}`);
assert.equal(result.unassignedWhitePixels, 1228, 'Must reproduce the original unfiltered candidate gap');
assert.equal(result.multiplyAssignedWhitePixels, 0);

const tileResults = [], width = info.width / 4, height = info.height / 4;
const colour = new Uint8Array(width * height * 4).fill(255);
for (let row = 0; row < 4; row++) for (let col = 0; col < 4; col++) {
  const tilePixels = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    const offset = (row * height + y) * info.width + col * width;
    tilePixels.set(pixels.subarray(offset, offset + width), y * width);
  }
  try {
    const fragments = runtime.extractTileOcclusion({ width: info.width, height: info.height, worldBounds: manifest.worldBounds },
      { row, col, width, height, channels: 4, pixels: colour }, { row, col, width, height, pixels: tilePixels }, groups);
    tileResults.push({ row, col, status: 'passed', whitePixels: fragments.reduce((n, f) => n + f.whitePixels, 0) });
  } catch (error) { tileResults.push({ row, col, status: 'rejected', error: error.message }); }
}
assert.ok(tileResults.some(tile => tile.status === 'rejected'));
assert.equal(hash(pixels), decodedBefore, 'Audit must not trim or alter decoded mask');
for (const entry of sources) assert.equal(hash(await readFile(resolve(root, entry.path))), entry.sha256, 'Original source changed during audit');
const tileVerification = await verifyMap(dirname(resolve(root, manifestPath)));
console.log(JSON.stringify({ kind: 'candidate-polygon-technical-audit', classification: 'technical-only-unapproved-candidate',
  production: { status: 'waiting', passed: false }, sources, width: info.width, height: info.height, worldBounds: manifest.worldBounds,
  coordinateMapping: { layoutPixels: layout.sourcePixels, polygonScale: scale, runtimeDepthAnchorUnit: 'mother-image-pixels',
    gateDepthAnchorUnit: 'world-y', worldY: 'worldBounds.y + runtimeDepthAnchorY * worldBounds.height / imageHeight' },
  semantics: 'mask-intersect-polygons', computed: result, runtimeOracle: oracle, runtimeMatches: true, tileVerification,
  runtimeExtractorTiles: tileResults, originalMaskUnmodified: true, filteredWhitePixels: 0, decodedMaskSha256: decodedBefore,
  notes: ['No approvals created or inferred', 'No scene, browser or game run',
    'Runtime extractor receives actual unfiltered candidate mask tiles and synthetic opaque colour pixels; this is a geometry check, not visual acceptance',
    'Historical nearest-neighbour fringe is preserved; layout x4 is a technical candidate mapping only'] }, null, 2));
process.exitCode = result.unassignedWhitePixels || result.multiplyAssignedWhitePixels ? 1 : 0;
