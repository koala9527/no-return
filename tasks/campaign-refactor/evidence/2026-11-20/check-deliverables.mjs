import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFile, readdir, stat, writeFile } from 'node:fs/promises';
import { dirname, isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const evidence = dirname(fileURLToPath(import.meta.url));
const root = resolve(evidence, '../../../..');
const maps = join(root, 'design/validation/ink-maps-2026-11-20');
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const json = async path => JSON.parse((await readFile(path, 'utf8')).replace(/^\uFEFF/, ''));
const exists = async path => { try { await stat(path); return true; } catch (error) { if (error.code === 'ENOENT') return false; throw error; } };

const docs = [
  'tasks/campaign-refactor/plan.md',
  'tasks/campaign-refactor/todo.md',
  'tasks/campaign-refactor/execution-2026-11-20.md',
  'design/gdd/campaign-ten-chapters.md',
  'design/gdd/systems-index.md',
  'design/reference/map-previews-2026-11-19/README.md',
  ...(await readdir(maps)).filter(file => file.endsWith('.md')).map(file => `design/validation/ink-maps-2026-11-20/${file}`),
];
let localLinks = 0;
let preservedBaselineWhitespaceLines = 0;
for (const file of docs) {
  const path = join(root, file), text = await readFile(path, 'utf8');
  const baselineLines = file === 'design/gdd/systems-index.md'
    ? new Set(execFileSync('git', ['show', `HEAD:${file}`], { cwd: root, encoding: 'utf8' }).split(/\r?\n/))
    : new Set();
  for (const [index, line] of text.split(/\r?\n/).entries()) {
    if (!/[\t ]+$/.test(line)) continue;
    assert(baselineLines.has(line), `${file}:${index + 1}: new trailing whitespace`);
    preservedBaselineWhitespaceLines++;
  }
  const prose = text.replace(/```[^]*?```/g, '');
  for (const match of prose.matchAll(/!?\[[^\]]*\]\(([^)]+)\)/g)) {
    const target = match[1].replace(/^<|>$/g, '').split('#')[0];
    if (!target || /^[a-z][a-z0-9+.-]*:/i.test(target) || isAbsolute(target)) continue;
    assert(await exists(resolve(dirname(path), decodeURIComponent(target))), `${file}: missing link ${target}`);
    localLinks++;
  }
}

const results = await json(join(maps, 'validation-results.json'));
const inventory = await json(join(maps, 'inventory.json'));
assert.equal(results.overallStatus, 'incomplete');
assert.equal(inventory.complete, false);
assert.equal(inventory.existingMaps, 9);
assert.equal(inventory.upscaled, false);
const states = {};
let mapBytes = 0;
for (const chapter of results.chapters) states[chapter.status] = (states[chapter.status] ?? 0) + 1;
assert.deepEqual(states, { 'visual-initial-pass': 4, 'requires-orthographic-review': 2, 'visual-failed': 3, 'generation-pending-rate-limit': 1 });
for (const image of inventory.images) {
  assert.equal(image.status, results.chapters.find(chapter => chapter.chapterId === image.chapterId).status);
  if (!image.file) continue;
  const bytes = await readFile(join(maps, image.file)), meta = await sharp(bytes).metadata();
  assert.equal(meta.format, 'png');
  assert.equal(meta.width, 1024);
  assert.equal(meta.height, 1024);
  assert.equal(bytes.length, image.bytes);
  assert.equal(sha(bytes), image.sha256);
  mapBytes += bytes.length;
}
assert.equal(mapBytes, 16270336);
assert.equal((await readdir(maps)).filter(file => /^\d{2}-.+\.png$/.test(file)).length, 9);
const tileDir = join(maps, 'chapter-one-native-tiles');
assert.equal((await readdir(join(tileDir, 'colour'))).length, 16);
assert.equal((await readdir(join(tileDir, 'mask'))).length, 16);

const before = await json(join(evidence, 'transaction/before-hashes.json'));
for (const file of before) assert.equal(sha(await readFile(join(evidence, 'transaction/before', file.path))), file.sha256);
const manifest = await json(join(evidence, 'baseline-contract/rollback-manifest.json'));
for (const file of [...manifest.createdFiles, ...manifest.unchangedFiles]) {
  assert.equal(sha(await readFile(join(root, file.file))), file.sha256, `primary hash: ${file.file}`);
}
for (const file of manifest.createdFiles) assert.equal(await exists(join(evidence, 'baseline-contract/rollback-copy', file.file)), false);
const rollback = await json(join(evidence, 'baseline-contract/rollback-result.json'));
assert.equal(rollback.exitStatus, 0);
for (const file of ['tools/map-pipeline.mjs', 'tests/tools/map-pipeline.test.mjs']) {
  assert.equal(await exists(join(evidence, 'map-pipeline/rollback-copy', file)), false);
}
assert.equal(sha(await readFile(join(root, 'tools/map-pipeline.mjs'))), sha(await readFile(join(evidence, 'map-pipeline/MODIFIED_FILE.mjs'))));
assert.match(await readFile(join(evidence, 'map-pipeline/rollback.txt'), 'utf8'), /ROLLBACK_OK: additive tool and test files restored to absent baseline/);

const artifacts = ['map-pipeline/MODIFIED_FILE.mjs', 'map-pipeline/DIFF_FILE.patch', 'VERIFICATION.txt', 'map-pipeline/ROLLBACK.sh'];
const reopenedArtifacts = [];
for (const file of artifacts) {
  const bytes = await readFile(join(evidence, file));
  assert(bytes.length > 0);
  reopenedArtifacts.push({ path: join(evidence, file), bytes: bytes.length, sha256: sha(bytes) });
}
const fullChecks = await json(join(evidence, 'final-checks.json'));
const assetChecks = await json(join(evidence, 'final-assets-checks.json'));
for (const check of [...fullChecks, ...assetChecks]) {
  assert.equal(check.exitStatus, 0);
  assert((await readFile(join(evidence, check.output))).length > 0);
}
assert.match(await readFile(join(evidence, 'final-jest.txt'), 'utf8'), /47 passed, 47 total/);
assert.match(await readFile(join(evidence, 'final-jest.txt'), 'utf8'), /449 passed, 449 total/);
assert.match(await readFile(join(evidence, 'final-map-pipeline.txt'), 'utf8'), /# pass 27\r?\n# fail 0/);
assert.match(await readFile(join(evidence, 'final-native-verify.txt'), 'utf8'), /VERIFIED 16 colour \+ 16 mask PNG tiles: blood-night 1024x1024/);

const report = {
  command: 'node tasks/campaign-refactor/evidence/2026-11-20/check-deliverables.mjs',
  result: 'PASS', exitStatus: 0, documentsChecked: docs.length, localLinksChecked: localLinks,
  preservedBaselineWhitespaceLines,
  existingMaps: 9, expectedMaps: 10, mapBytes, states, nativeColourTiles: 16, nativeMaskTiles: 16,
  originalDocumentSnapshotsChecked: before.length, liveContractFileHashesChecked: manifest.createdFiles.length + manifest.unchangedFiles.length,
  rollbackCopiesMatchAbsentBaseline: true, liveModifiedFilesRetained: true, reopenedArtifacts,
};
await writeFile(join(evidence, 'final-deliverables-audit.json'), JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(report));
