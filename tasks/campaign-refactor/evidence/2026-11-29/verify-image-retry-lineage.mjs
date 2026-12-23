import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import sharp from 'sharp';

const version = process.argv[2];
if (!/^v\d+$/.test(version ?? '')) throw new Error('Supply version');
const root = process.argv[3] ?? 'tasks/campaign-refactor/evidence/2026-11-29';
if (!/^tasks\/campaign-refactor\/evidence\/\d{4}-\d{2}-\d{2}$/.test(root)) throw new Error('Dated evidence path required');
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const requestBytes = await readFile(`${root}/blood-night-${version}-request.json`);
const resultBytes = await readFile(`${root}/blood-night-${version}-result.json`);
const request = JSON.parse(requestBytes), result = JSON.parse(resultBytes);
assert.equal(request.prompt, result.prompt);
assert.deepEqual(result.referenced_image_paths, request.referenced_image_paths);
for (const input of result.inputs) assert.equal(hash(await readFile(input.path)), input.sha256);
const bytes = await readFile(result.source), original = await readFile(result.original);
assert.equal(hash(bytes), result.sha256);
assert.equal(hash(original), result.originalSha256);
const meta = await sharp(bytes).metadata();
assert.equal(meta.format, 'png'); assert.equal(meta.width, result.width); assert.equal(meta.height, result.height);
const decode = b => sharp(b).toColourspace('srgb').removeAlpha().raw().toBuffer();
const pixels = await decode(bytes);
assert.equal(hash(pixels), result.decodedRgbSha256);
assert(pixels.equals(await decode(original)));
assert.equal(result.productionApproved, false); assert.equal(result.highResolutionApproved, false);
assert.equal(result.userReview, 'pending'); assert.equal(result.artReview, 'pending');
const firstInput = await readFile(result.inputs[0].path), inputMeta = await sharp(firstInput).metadata();
let pixelComparison = null;
if (inputMeta.width === meta.width && inputMeta.height === meta.height) {
  const before = await decode(firstInput);
  let changedPixels = 0, changedOutsideShelfContents = 0, maxChannelDelta = 0, absoluteDelta = 0;
  for (let i = 0; i < pixels.length; i += 3) {
    let changed = false;
    for (let ch = 0; ch < 3; ch++) {
      const delta = Math.abs(pixels[i + ch] - before[i + ch]);
      changed ||= delta > 0; maxChannelDelta = Math.max(maxChannelDelta, delta); absoluteDelta += delta;
    }
    if (!changed) continue;
    changedPixels++;
    const p = i / 3, x = p % meta.width, y = Math.floor(p / meta.width);
    if (!(x >= 134 && x <= 159 && ((y >= 493 && y <= 570) || (y >= 585 && y <= 681)))) changedOutsideShelfContents++;
  }
  pixelComparison = { reference: result.inputs[0].path, changedPixels, totalPixels: meta.width * meta.height,
    maxChannelDelta, meanAbsoluteChannelDelta: absoluteDelta / pixels.length,
    ...(version === 'v17' ? { changedOutsideShelfContents,
      note: 'Exact RGB comparison outside the two prompted shelf rectangles; not segmentation, visual similarity, or structural acceptance.' } : {}) };
}
const report = { kind: 'image-file-lineage-and-rgb-difference-only', date: result.date, status: 'PASS',
  version, source: result.source, sha256: result.sha256, width: meta.width, height: meta.height,
  requestSha256: hash(requestBytes), resultSha256: hash(resultBytes), inputHashesUnchanged: true,
  pngPixelsMatchOriginal: true, divisibleBy4: meta.width % 4 === 0 && meta.height % 4 === 0,
  pixelComparison, productionApproved: false, humanReview: 'pending',
  note: 'PASS checks byte preservation and metadata only. Actual changes beyond the requested region are reported, never treated as registration or visual approval.' };
await writeFile(`${root}/interior-${version}-lineage.json`, JSON.stringify(report, null, 2) + '\n', { flag: 'wx' });
console.log(JSON.stringify(report));
