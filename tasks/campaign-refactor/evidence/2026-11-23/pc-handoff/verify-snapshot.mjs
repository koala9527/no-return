import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const evidence = dirname(fileURLToPath(import.meta.url));
const root = resolve(evidence, '../../../../..');
const maps = resolve(root, 'design/validation/ink-maps-2026-11-20');
const revisions = resolve(maps, 'revisions-2026-11-21');
const imperialRecordOverride = process.argv[2] ? resolve(process.argv[2]) : undefined;
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const json = async file => JSON.parse(await readFile(file, 'utf8'));
const within = (base, file) => {
  const target = resolve(base, file);
  const rel = relative(base, target);
  assert(rel && rel !== '..' && !rel.startsWith(`..${sep}`) && !isAbsolute(rel), `Escaped path: ${file}`);
  return target;
};
let passed = 0;
let failed = 0;
async function check(label, run) {
  try { await run(); passed++; console.log(`PASS: ${label}`); }
  catch (error) { failed++; console.error(`FAIL: ${label}: ${error.message}`); }
}

for (const name of (await readdir(revisions)).filter(name => /^provenance-.+\.json$/.test(name))) {
  await check(name, async () => {
    const p = await json(name === 'provenance-05-imperial-city-v2-candidate.json' && imperialRecordOverride
      ? imperialRecordOverride : resolve(revisions, name));
    const original = await readFile(within(revisions, p.projectOriginal));
    const converted = await readFile(within(revisions, p.losslessProjectPng ?? p.projectFile));
    assert.equal(original.length, p.projectOriginalBytes);
    assert.equal(sha(original), p.projectOriginalSha256);
    assert.equal(sha(original), p.generatedSourceSha256);
    assert.equal(converted.length, p.losslessProjectPngBytes ?? p.bytes);
    assert.equal(sha(converted), p.losslessProjectPngSha256 ?? p.sha256);
    const metadata = await sharp(converted).metadata();
    assert.equal(metadata.format, 'png');
    assert.equal(metadata.width, p.width);
    assert.equal(metadata.height, p.height);
    const sourceRgb = await sharp(original).removeAlpha().raw().toBuffer();
    const convertedRgb = await sharp(converted).removeAlpha().raw().toBuffer();
    assert.equal(sha(sourceRgb), sha(convertedRgb));
    assert.equal(sha(convertedRgb), p.decodedRgbSha256);
    await readFile(within(revisions, p.promptRecord));
  });
}

const review = await json(resolve(root, 'tasks/campaign-refactor/evidence/2026-11-21/map-candidate-review-2026-11-21.json'));
await check('ten pending candidates, not production approvals', async () => {
  assert.equal(review.requiredMaps, 10);
  assert.equal(review.candidates.length, 10);
  assert.equal(new Set(review.candidates.map(p => p.chapterId)).size, 10);
  assert.equal(review.userApproval, 'pending');
  assert.equal(review.runtimeVerified, false);
  for (const p of review.candidates) {
    const bytes = await readFile(within(maps, p.projectFile));
    const metadata = await sharp(bytes).metadata();
    assert.equal(bytes.length, p.bytes);
    assert.equal(sha(bytes), p.sha256);
    assert.equal(metadata.format, p.format);
    assert.equal(metadata.width, p.width);
    assert.equal(metadata.height, p.height);
    assert.equal(p.productionApproved, false);
    assert.equal(p.gameplayVerified, false);
    assert.equal(p.userReview, 'pending');
  }
});

for (const [file, status, count] of [
  ['2026-11-21/map-tile-lab-ink-silhouette/browser-verification.json', 'PASS', 6],
  ['2026-11-21/graybox-route-smoke/browser-verification.json', 'FAIL', 11],
  ['2026-11-21/graybox-route-smoke-settled/browser-verification.json', 'PASS', 17],
  ['2026-11-20/restart/legacy-browser-final/browser-verification.json', 'FAIL', 7],
]) {
  await check(`preserved runtime report: ${file}`, async () => {
    const report = await json(resolve(root, 'tasks/campaign-refactor/evidence', file));
    assert.equal(report.status, status);
    assert.equal(report.checks.length, count);
  });
}

await check('source bytes unchanged by this save-only turn', async () => {
  const snapshot = await json(resolve(evidence, 'source-hashes-before.json'));
  for (const p of snapshot.files) assert.equal(sha(await readFile(within(root, p.file))), p.sha256, p.file);
});
console.log(`SNAPSHOT: ${passed} passed; ${failed} failed`);
process.exitCode = failed ? 1 : 0;
