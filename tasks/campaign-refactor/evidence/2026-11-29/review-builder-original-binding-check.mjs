// Focused original-image ownership check. Reads real assets; writes no files.
// Run from any cwd: node <this-file>. Exit 1 means a check failed (expected for RED).
import { readFile, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve, dirname, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import sharp from 'sharp';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../../..');
const builderPath = resolve(root, 'tools/build-campaign-review.mjs');
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const source = await readFile(builderPath, 'utf8');
const startedAt = new Date().toISOString();
const cut = 'await mkdir(output, { recursive: true });';
assert.equal(source.split(cut).length, 2, 'Expected the builder write boundary exactly once');
// Compile the current builder only up to its output boundary, with read-only dependencies.
const body = source.slice(0, source.indexOf(cut))
  .replace(/^import .*;\r?\n/gm, '')
  .replaceAll('import.meta.url', JSON.stringify(pathToFileURL(builderPath).href));
assert(!/\b(?:writeFile|mkdir)\s*\(/.test(body), 'Unexpected write before output boundary');
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
const build = new AsyncFunction('readFile', 'readdir', 'createHash', 'resolve', 'dirname',
  'relative', 'fileURLToPath', 'sharp', `${body}\nreturn {packet,html};`);
const run = (reader = readFile) => build(reader, readdir, createHash, resolve, dirname,
  relative, fileURLToPath, sharp);
const results = [];
const check = async (name, fn) => {
  try {
    const detail = await fn();
    results.push({ name, status: 'PASS', ...detail });
  } catch (error) {
    results.push({ name, status: 'FAIL', error: error.message });
  }
};
const baseline = await run();
const revision = (chapterId, version) => baseline.packet.revisions.find(r =>
  r.chapterId === chapterId && r.version === version);
const v2 = revision('01', 'v2');
const v3 = revision('01', 'v3');
const v11 = revision('01', 'v11');
const imperial = revision('05', 'v3');
assert(v2 && v3 && v11 && imperial, 'Required existing regression fixtures missing');

await check('valid-v2-v3-JPEG-and-05-v3-PNG-originals', async () => {
  assert.equal(v2.original.format, 'jpeg');
  assert(v2.original.source.endsWith('/01-blood-night-v2.jpeg'));
  assert.equal(v3.original.format, 'jpeg');
  assert(v3.original.source.endsWith('/01-blood-night-v3.jpeg'));
  assert.equal(imperial.original.format, 'png');
  assert.equal(imperial.original.source, imperial.source);
  return { originals: [v2, v3, imperial].map(r => ({ chapterId: r.chapterId,
    version: r.version, source: r.original.source, sha256: r.original.sha256 })) };
});
await check('multi-chapter-IDs-and-pending-status-preserved', async () => {
  assert.equal(v3.reviewId, 'revision-v3');
  assert.equal(imperial.reviewId, 'revision-05-v3');
  const ids = [...baseline.html.matchAll(/(?<![\w-])id="([^"]+)"/g)].map(m => m[1]);
  assert.equal(new Set(ids).size, ids.length);
  for (const r of baseline.packet.revisions) {
    assert.equal(r.userReview, 'pending');
    assert.equal(r.artReview, 'pending');
    assert.equal(r.productionApproved, false);
    assert.deepEqual(r.decisions, { style: 'pending', layout: 'pending', notes: '' });
  }
  return { duplicateIds: 0, revisions: baseline.packet.revisions.map(r => `${r.chapterId}:${r.version}`) };
});
await check('r2-SVG-and-superseded-source-evidence-retained', async () => {
  assert.equal(v11.layoutReview.revision, 2);
  assert(v11.layoutReview.json.endsWith('-r2.json'));
  const layout = JSON.parse(await readFile(resolve(root, v11.layoutReview.json), 'utf8'));
  const points = layout.arenas.find(a => a.id === 'arena-temple').geometry.points;
  assert.deepEqual(points.slice(-2), [[576, 435], [494, 435]]);
  assert(baseline.html.includes(`points="${points.map(p => p.join(',')).join(' ')}"`));
  assert(baseline.html.includes('id="layout-01-v11"'));
  for (const gap of layout.routeGaps) assert.equal(gap.polyline, null);
  for (const [field, hashField] of [['json', 'jsonSha256'], ['markdown', 'markdownSha256']]) {
    assert.equal(sha(await readFile(resolve(root, layout.supersedes[field]))), layout.supersedes[hashField]);
    assert.equal(v11.layoutReview.supersedes[field], layout.supersedes[field]);
  }
  return { revision: 2, unchangedGaps: layout.routeGaps.length, supersededFilesHashMatched: 2 };
});

// Synthetic paths below are memory aliases to real, unmodified bytes. No fixture files
// are created; wrong ownership must fail even when SHA/size/format are all correct.
async function expectOriginalRejected(name, target, originalSource, bytesSource,
  hash, format, expectedError = /Revision original\/chapter\/version\/date mismatch:/) {
  await check(name, async () => {
    const targetPath = resolve(root, target.sourceRecord);
    const aliasPath = resolve(root, originalSource);
    const bytes = await readFile(resolve(root, bytesSource));
    const reader = async (file, ...options) => {
      if (resolve(file) === targetPath) {
        const record = JSON.parse(await readFile(file, 'utf8'));
        if (target.chapterId === '01' && target.version === 'v2') {
          record.output = originalSource; record.sha256 = hash; record.format = format;
        } else {
          record.original = originalSource; record.originalSha256 = hash; record.originalFormat = format;
        }
        return Buffer.from(JSON.stringify(record));
      }
      if (resolve(file) === aliasPath) return bytes;
      return readFile(file, ...options);
    };
    let rejected;
    try { await run(reader); } catch (error) { rejected = error; }
    assert(rejected, `ACCEPTED wrong original ${originalSource} as ${target.chapterId}:${target.version}`);
    assert.match(rejected.message, expectedError);
    return { literalError: rejected.message };
  });
}
assert.equal(v11.width, imperial.width);
assert.equal(v11.height, imperial.height);
await expectOriginalRejected('reject-real-same-size-cross-chapter-original', imperial,
  v11.source, v11.source, v11.sha256, 'png');
for (const [axis, originalSource] of [
  ['chapter', imperial.source.replace('/05-imperial', '/01-imperial')],
  ['slug', imperial.source.replace('05-imperial-city', '05-blood-night')],
  ['version', imperial.source.replace('-v3.png', '-v4.png')],
  ['date', imperial.source.replace('revisions-2026-11-29/', 'revisions-2026-11-28/')],
]) {
  await expectOriginalRejected(`reject-${axis}-only-mismatch-with-valid-image-bytes`, imperial,
    originalSource, imperial.source, imperial.sha256, 'png');
}
await expectOriginalRejected('reject-legacy-v2-output-replaced-by-real-v3-JPEG', v2,
  v3.original.source, v3.original.source, v3.original.sha256, 'jpeg');
await expectOriginalRejected('still-reject-correct-path-with-wrong-original-SHA', imperial,
  imperial.original.source, imperial.original.source, '0'.repeat(64), 'png', /Revision differs from its source record:/);

const finalHash = sha(await readFile(builderPath));
await check('builder-stable-during-verification', async () => {
  assert.equal(finalHash, sha(source));
});
for (const result of results) console.log(JSON.stringify(result));
const failed = results.filter(r => r.status === 'FAIL').length;
console.log(JSON.stringify({ summary: failed ? 'FAIL' : 'PASS', passed: results.length - failed,
  failed, total: results.length, startedAt, finishedAt: new Date().toISOString(),
  builderSha256: sha(source), builderSha256After: finalHash,
  baselinePacketSha256: sha(JSON.stringify(baseline.packet)), baselineHtmlSha256: sha(baseline.html),
  builderOutputWrites: 0, scriptWrites: 0, browserUsed: false }));
process.exitCode = failed ? 1 : 0;
