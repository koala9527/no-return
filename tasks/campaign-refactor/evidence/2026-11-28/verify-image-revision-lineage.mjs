import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import sharp from 'sharp';

const prefix = 'tasks/campaign-refactor/evidence/2026-11-28';
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const files = (await import('node:fs/promises')).readdir(prefix);
const versions = (await files).map(name => /^blood-night-v(\d+)-result\.json$/.exec(name)?.[1])
  .filter(Boolean).map(Number).filter(n => n >= 3).sort((a, b) => a - b);
assert(versions.length >= 1);
const entries = [];
for (const version of versions) {
  const stem = `${prefix}/blood-night-v${version}`;
  const requestBytes = await readFile(`${stem}-request.json`);
  const resultBytes = await readFile(`${stem}-result.json`);
  const request = JSON.parse(requestBytes);
  const result = JSON.parse(resultBytes);
  assert.equal(request.prompt, result.prompt);
  assert.equal(result.version, `v${version}`);
  for (const input of result.inputs) assert.equal(hash(await readFile(input.path)), input.sha256);
  const bytes = await readFile(result.source);
  const original = await readFile(result.original);
  const metadata = await sharp(bytes).metadata();
  assert.equal(hash(bytes), result.sha256);
  assert.equal(hash(original), result.originalSha256);
  assert.equal(metadata.width, result.width); assert.equal(metadata.height, result.height);
  const pixels = await sharp(bytes).toColourspace('srgb').removeAlpha().raw().toBuffer();
  assert.equal(hash(pixels), result.decodedRgbSha256);
  assert(pixels.equals(await sharp(original).toColourspace('srgb').removeAlpha().raw().toBuffer()));
  assert.equal(result.productionApproved, false); assert.equal(result.highResolutionApproved, false);
  assert.equal(result.userReview, 'pending'); assert.equal(result.artReview, 'pending');
  entries.push({ version: result.version, source: result.source, sha256: result.sha256,
    width: result.width, height: result.height, originalFormat: result.originalFormat,
    requestSha256: hash(requestBytes), resultSha256: hash(resultBytes),
    inputHashesUnchanged: true, pngPixelsMatchOriginal: true, divisibleBy4: result.width % 4 === 0 && result.height % 4 === 0 });
}
const report = { kind: 'image-file-lineage-verification-only', status: 'PASS', entries,
  productionApproved: false, humanReview: 'pending', visualReviewPassed: false,
  note: 'File provenance and pixel preservation only. No world size, art, HD, mask, collision, spawn or runtime approval.' };
const outputPath = process.env.LINEAGE_OUTPUT ?? `${prefix}/image-revisions-lineage.json`;
await writeFile(outputPath, JSON.stringify(report, null, 2) + '\n', { flag: 'wx' });
console.log(JSON.stringify({ status: report.status, checkedRevisions: entries.length, productionApproved: false }));
