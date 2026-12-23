import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import sharp from 'sharp';

const root = 'tasks/campaign-refactor/evidence/2026-11-29';
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const entries = [];
for (const stem of ['blood-night-v13', 'imperial-city-v3']) {
  const requestBytes = await readFile(`${root}/${stem}-request.json`);
  const resultBytes = await readFile(`${root}/${stem}-result.json`);
  const request = JSON.parse(requestBytes), result = JSON.parse(resultBytes);
  assert.equal(request.prompt, result.prompt);
  assert.deepEqual(result.referenced_image_paths, request.referenced_image_paths);
  for (const input of result.inputs) assert.equal(hash(await readFile(input.path)), input.sha256);
  const bytes = await readFile(result.source), original = await readFile(result.original);
  const meta = await sharp(bytes).metadata();
  assert.equal(hash(bytes), result.sha256); assert.equal(hash(original), result.originalSha256);
  assert.equal(meta.width, result.width); assert.equal(meta.height, result.height);
  const decode = b => sharp(b).toColourspace('srgb').removeAlpha().raw().toBuffer();
  const pixels = await decode(bytes);
  assert.equal(hash(pixels), result.decodedRgbSha256); assert(pixels.equals(await decode(original)));
  assert.equal(result.productionApproved, false); assert.equal(result.highResolutionApproved, false);
  assert.equal(result.userReview, 'pending'); assert.equal(result.artReview, 'pending');
  entries.push({ chapterId: result.chapterId, version: result.version, source: result.source,
    sha256: result.sha256, width: result.width, height: result.height, originalFormat: result.originalFormat,
    requestSha256: hash(requestBytes), resultSha256: hash(resultBytes), inputHashesUnchanged: true,
    pngPixelsMatchOriginal: true, divisibleBy4: result.width % 4 === 0 && result.height % 4 === 0 });
}
const report = { kind: 'image-file-lineage-verification-only', date: '2026-11-29', status: 'PASS', entries,
  productionApproved: false, humanReview: 'pending', visualReviewPassed: false,
  note: 'File and pixel preservation only. No world size, art, HD, mask, collision, spawn or runtime approval.' };
await writeFile(`${root}/new-image-lineage.json`, JSON.stringify(report, null, 2) + '\n', { flag: 'wx' });
console.log(JSON.stringify({ status: report.status, checkedRevisions: entries.length, productionApproved: false }));
