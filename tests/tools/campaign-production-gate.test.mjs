import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import test from 'node:test';
import sharp from 'sharp';
import { analyzePolygonMaskOwnership, evaluateProductionGate, REPOSITORY_ROOT } from '../../tools/campaign-production-gate.mjs';
import { exportMap } from '../../tools/map-pipeline.mjs';

// Entirely synthetic attestations, pixels and observations; never actual approvals/gameplay.
// All writes, including temporary fixtures, stay inside this task's evidence directory.
const evidenceRoot = resolve(REPOSITORY_ROOT, 'tasks/campaign-refactor/evidence/2026-11-28/polygon-gate/review-fix');
const cli = resolve(REPOSITORY_ROOT, 'tools/campaign-production-gate.mjs');
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const now = Date.parse('2026-11-28T12:00:00Z');
const worldBounds = { x: 40, y: 80, width: 800, height: 800 };
const run = (...args) => spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8', cwd: REPOSITORY_ROOT });

async function workspace(t) {
  await mkdir(evidenceRoot, { recursive: true });
  const root = await mkdtemp(join(evidenceRoot, '.fixture-'));
  t.after(async () => {
    const allowed = await realpath(evidenceRoot), target = await realpath(root), rel = relative(allowed, target);
    assert.ok(rel.startsWith('.fixture-') && !rel.includes(sep) && !isAbsolute(rel), 'Only remove this test-owned fixture');
    await rm(target, { recursive: true });
  });
  const bytes = async (path, content) => {
    await mkdir(dirname(join(root, path)), { recursive: true });
    await writeFile(join(root, path), content);
    return { path, sha256: hash(content) };
  };
  const json = (path, value) => bytes(path, Buffer.from(JSON.stringify(value, null, 2) + '\n'));
  const load = async ref => JSON.parse(await readFile(join(root, ref.path), 'utf8'));
  const update = async (ref, change) => {
    const doc = await load(ref); change(doc);
    Object.assign(ref, await json(ref.path, doc));
    return doc;
  };
  return { root, bytes, json, load, update };
}

async function fixture(t) {
  const f = await workspace(t);
  const original = await sharp({ create: { width: 4, height: 4, channels: 3, background: '#574231' } }).png().toBuffer();
  const high = await sharp({ create: { width: 8, height: 8, channels: 3, background: '#675241' } }).png().toBuffer();
  const maskPixels = Buffer.alloc(64);
  for (let i = 0; i < 64; i++) maskPixels[i] = i % 3 === 0 ? 255 : 0;
  const mask = await sharp(maskPixels, { raw: { width: 8, height: 8, channels: 1 } }).toColourspace('b-w').png().toBuffer();
  const evidence = await f.bytes('synthetic-evidence.txt', Buffer.from('SYNTHETIC TEST ONLY: no real user, artist, game run or human participants.\n'));
  const execution = { startedAt: '2026-11-27T01:00:00Z', finishedAt: '2026-11-27T01:00:02Z', wallClockMs: 2000,
    exitCode: 0, command: 'synthetic fixture', log: evidence };
  f.approve = (path, role, binding, scopes) => f.json(path, { schemaVersion: 1, kind: 'campaign-approval', status: 'approved',
    role, reviewer: { type: 'human', id: `synthetic-${role}` }, approvedAt: '2026-11-27T02:00:00Z', scopes, binding,
    origin: { kind: role === 'user' ? 'user-message' : 'art-review', locator: 'synthetic-fixture-only', record: evidence } });
  const reviews = [], candidates = [];
  for (let i = 1; i <= 10; i++) {
    const number = String(i).padStart(2, '0');
    const source = await f.bytes(`maps/${number}.png`, original);
    const review = { candidateChapterId: number, chapterId: `chapter-${number}`, mapId: `map-${number}`, status: 'ready', worldBounds, source };
    const binding = { chapterId: review.chapterId, mapId: review.mapId, worldBounds, sourceSha256: source.sha256 };
    review.approvals = {};
    for (const role of ['user', 'art']) review.approvals[role] = await f.approve(`review-${number}-${role}.json`, role, binding, ['source-style', 'world-layout']);
    reviews.push(review);
    candidates.push({ chapterId: number, projectFile: `${number}.png`, width: 4, height: 4, bytes: original.length, sha256: source.sha256,
      userReview: 'pending', productionApproved: false }); // historical index is selection, never approval
  }
  const candidateIndex = await f.json('index.json', { schemaVersion: 1, requiredMaps: 10, candidates });
  const base = { chapterId: reviews[0].chapterId, mapId: reviews[0].mapId, worldBounds, sourceSha256: reviews[0].source.sha256 };
  const p = { candidateChapterId: '01', status: 'ready', binding: base,
    highResolution: { image: await f.bytes('high.png', high) }, mask: { image: await f.bytes('mask.png', mask) } };
  const hdBinding = { ...base, highResolutionSha256: p.highResolution.image.sha256 };
  p.highResolution.provenance = await f.json('hd-provenance.json', { schemaVersion: 1, kind: 'high-resolution-provenance', status: 'production',
    binding: hdBinding, method: 'model-super-resolution', tool: { name: 'synthetic-tool', version: '1' }, model: { name: 'synthetic-model', sha256: evidence.sha256 }, execution, license: evidence });
  p.mask.groups = await f.json('groups.json', { schemaVersion: 1, kind: 'occlusion-groups', status: 'production', binding: { ...hdBinding, maskSha256: p.mask.image.sha256 },
    ownership: { kind: 'mask-intersect-pixel-bounds' },
    groups: ['roof', 'canopy', 'wall-edge'].map((type, i) => ({ id: `group-${i}`, type,
      pixelBounds: { x: 0, y: i * 3, width: 8, height: i === 2 ? 2 : 3 }, depthAnchorY: 100 + i * 40 })) });
  const dataBinding = { ...hdBinding, maskSha256: p.mask.image.sha256, occlusionGroupsSha256: p.mask.groups.sha256 };
  p.mask.provenance = await f.json('mask-provenance.json', { schemaVersion: 1, kind: 'mask-provenance', status: 'production', binding: dataBinding,
    method: 'pixel-authored', resampling: 'none', unassignedWhitePixels: 0, sourceRecord: evidence });
  for (const [key, kind] of [['collision', 'collision-data'], ['spawns', 'spawn-data']]) {
    p[key] = await f.json(`${key}.json`, { schemaVersion: 1, kind, status: 'production', derivation: 'independent-world-data', derivedFromMask: false,
      binding: hdBinding, data: { syntheticFixture: true }, sourceRecord: evidence });
  }
  await f.json('export-config.json', { chapterId: base.chapterId, mapId: base.mapId, worldBounds,
    metadata: { purpose: 'production', notFinal: false, userApproval: 'approved', maskMethod: 'pixel-authored', collisionStatus: 'production', spawnStatus: 'production' } });
  await exportMap({ map: join(f.root, 'high.png'), mask: join(f.root, 'mask.png'), config: join(f.root, 'export-config.json'), out: join(f.root, 'tiles') });
  p.tiles = { manifest: { path: 'tiles/manifest.json', sha256: hash(await readFile(join(f.root, 'tiles/manifest.json'))) } };
  p.runtime = { build: await f.bytes('runtime-build.txt', Buffer.from('synthetic-build')) };
  const assetBinding = { ...dataBinding, tilesManifestSha256: p.tiles.manifest.sha256, collisionSha256: p.collision.sha256, spawnSha256: p.spawns.sha256 };
  const planBinding = { ...assetBinding, runtimeBuildSha256: p.runtime.build.sha256 };
  const routes = ['main', 'branch-return', 'building', 'exit', 'checkpoint'].map(kind => ({ id: kind, kind }));
  p.runtime.plan = await f.json('runtime-plan.json', { schemaVersion: 1, kind: 'runtime-plan', status: 'production', binding: planBinding,
    routes, collisionCaseIds: ['wall-and-door'], dynamicCaseIds: ['gate'] });
  const bundle = { ...planBinding, runtimePlanSha256: p.runtime.plan.sha256 };
  const coverage = ['traversal:horizontal', 'traversal:vertical', 'dual-actor:front-to-back', 'dual-actor:back-to-front', 'render:seams', 'render:unoccluded', 'render:mask-ownership',
    ...['roof', 'canopy', 'wall-edge'].flatMap(type => [`occlusion:${type}:front-to-back`, `occlusion:${type}:back-to-front`]),
    ...routes.map(r => `route:${r.id}`), 'collision:wall-and-door', 'dynamic:gate:transition', 'dynamic:gate:retry'];
  p.runtime.reports = [await f.json('runtime-report.json', { schemaVersion: 1, kind: 'campaign-runtime-report', status: 'passed', classification: 'production', binding: bundle,
    scene: { kind: 'production', id: 'chapter-scene', entrypoint: 'http://127.0.0.1:4173/?chapter=01' },
    execution: { ...execution, mode: 'real-input', runner: 'isolated-browser' }, diagnostics: [],
    checks: coverage.map(id => ({ id, status: 'passed', observed: { synthetic: true }, evidence: [evidence],
      ...(id.startsWith('dual-actor:') ? { actors: [{ id: 'player', kind: 'player' }, { id: 'boss', kind: 'boss' }] } : {}) })) })];
  p.approvals = {};
  for (const role of ['user', 'art']) p.approvals[role] = await f.approve(`production-${role}.json`, role, assetBinding, ['high-resolution-detail', 'mask-edges', 'independent-data']);
  const manifest = { schemaVersion: 1, kind: 'campaign-production-gate', status: 'ready', candidateRoot: 'maps', candidateIndex, reviews, pilot: p };
  f.manifest = manifest; f.p = p; f.evidence = evidence; f.bundle = bundle;
  f.evaluate = () => evaluateProductionGate(manifest, { root: f.root, now });
  return f;
}

function waiting(report, code, pattern) {
  assert.equal(report.production.passed, false);
  assert.equal(report.production.status, 'waiting');
  assert.equal(report.milestones.M04.status, 'waiting');
  const issues = report.issues.filter(issue => issue.code === code);
  assert.ok(issues.length > 0, `Expected ${code}; got ${JSON.stringify(report.issues)}`);
  if (pattern) assert.ok(issues.some(issue => pattern.test(issue.message)), JSON.stringify(issues));
}

test('complete synthetic evidence passes M01-M04 without C03 participants', async t => {
  const f = await fixture(t), report = await f.evaluate();
  assert.deepEqual(report.issues, []);
  assert.equal(report.technical.status, 'passed');
  assert.equal(report.technical.result.tiles, 32);
  assert.deepEqual(report.maskOwnership, { status: 'passed', semantics: 'mask-intersect-pixel-bounds', whitePixels: 22,
    outsideAllBoundsWhitePixels: 0, multipleBoundsWhitePixels: 0, unassignedWhitePixels: 0, multiplyAssignedWhitePixels: 0 });
  assert.equal(report.production.passed, true);
  assert.ok(Object.values(report.milestones).every(stage => stage.status === 'passed'));
  assert.equal(report.c03.minimumRealFirstTimePlayers, 5);
  assert.equal(report.c03.blocksM01M04, false);
  assert.equal(report.c03.status, 'deferred');
  await f.json('manifest.json', f.manifest);
  const result = run('check', '--manifest', join(f.root, 'manifest.json'), '--root', f.root);
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.equal(JSON.parse(result.stdout).production.passed, true);
});

test('missing/pending approvals keep technically valid 32 tiles waiting and CLI exits 1', async t => {
  const f = await fixture(t);
  f.manifest.reviews[0].approvals.user = { status: 'pending', path: null, sha256: null };
  const report = await f.evaluate();
  waiting(report, 'REVIEW_APPROVAL', /Missing artifact/);
  assert.equal(report.technical.status, 'passed');
  assert.ok(report.milestones.M02.waitingFor.includes('M01'));
  await f.json('manifest.json', f.manifest);
  const result = run('check', '--manifest', join(f.root, 'manifest.json'), '--root', f.root);
  assert.equal(result.status, 1);
  assert.equal(JSON.parse(result.stdout).technical.status, 'passed');
});

test('empty, null and malformed shape manifests never vacuously pass', async t => {
  const f = await workspace(t);
  for (const manifest of [null, {}, { reviews: [] }, { reviews: [null], pilot: { runtime: { reports: [null] } } }]) {
    const report = await evaluateProductionGate(manifest, { root: f.root, now });
    waiting(report, 'MANIFEST');
    waiting(report, 'REVIEW_COVERAGE');
  }
});

for (const [name, change, code, pattern] of [
  ['duplicate chapter review', f => { f.manifest.reviews[9] = f.manifest.reviews[0]; }, 'REVIEW_COVERAGE', /exactly one/],
  ['pending root', f => { f.manifest.status = 'pending'; }, 'MANIFEST', /pending/],
  ['pending map review', f => { f.manifest.reviews[0].status = 'pending'; }, 'REVIEW_SOURCE', /ready/],
  ['missing world range', f => { delete f.manifest.reviews[0].worldBounds; }, 'REVIEW_SOURCE', /world bounds/],
  ['different pilot map', f => { f.p.binding = { ...f.p.binding, mapId: 'another-map' }; }, 'PILOT_IDENTITY', /mapId/],
  ['swapped independent data', f => { f.p.spawns = f.p.collision; }, 'INDEPENDENT_DATA', /spawn-data/],
  ['no runtime reports', f => { f.p.runtime.reports = []; }, 'RUNTIME_REPORTS', /At least one/],
]) test(`rejects ${name}`, async t => {
  const f = await fixture(t); change(f); waiting(await f.evaluate(), code, pattern);
});

for (const [name, field, change, code, pattern] of [
  ['agent approval', f => f.manifest.reviews[0].approvals.user, d => { d.reviewer.type = 'agent'; }, 'REVIEW_APPROVAL', /real human/],
  ['approval pending inside referenced record', f => f.manifest.reviews[0].approvals.art, d => { d.status = 'pending'; }, 'REVIEW_APPROVAL', /status/],
  ['approval missing original source', f => f.manifest.reviews[0].approvals.user, d => { delete d.origin.record; }, 'REVIEW_APPROVAL', /artifact/],
  ['approval for old world range', f => f.manifest.reviews[0].approvals.user, d => { d.binding.worldBounds.width += 1; }, 'REVIEW_APPROVAL', /worldBounds/],
  ['approval for another chapter', f => f.manifest.reviews[0].approvals.user, d => { d.binding.chapterId = 'other'; }, 'REVIEW_APPROVAL', /chapterId/],
  ['approval for stale HD image', f => f.p.approvals.art, d => { d.binding.highResolutionSha256 = '0'.repeat(64); }, 'PRODUCTION_APPROVAL', /highResolutionSha256/],
  ['future approval', f => f.manifest.reviews[0].approvals.user, d => { d.approvedAt = '2099-01-01T00:00:00Z'; }, 'REVIEW_APPROVAL', /future/],
  ['interpolated HD', f => f.p.highResolution.provenance, d => { d.method = 'bicubic'; }, 'HIGH_RESOLUTION', /not interpolation/],
  ['unrecorded HD exit code', f => f.p.highResolution.provenance, d => { d.execution.exitCode = null; }, 'HIGH_RESOLUTION', /exitCode/],
  ['candidate mask provenance', f => f.p.mask.provenance, d => { d.status = 'candidate'; }, 'MASK_PROVENANCE', /status/],
  ['nearest-neighbour mask', f => f.p.mask.provenance, d => { d.method = 'nearest-neighbour'; }, 'MASK_PROVENANCE', /no resampling/],
  ['resampled mask disguised as authored', f => f.p.mask.provenance, d => { d.resampling = 'nearest'; }, 'MASK_PROVENANCE', /no resampling/],
  ['unassigned mask pixels', f => f.p.mask.provenance, d => { d.unassignedWhitePixels = 1228; }, 'MASK_PROVENANCE', /unassigned/],
  ['mask-derived collision', f => f.p.collision, d => { d.derivedFromMask = true; }, 'INDEPENDENT_DATA', /independent/],
  ['candidate spawn data', f => f.p.spawns, d => { d.status = 'candidate-awaiting-runtime-validation'; }, 'INDEPENDENT_DATA', /status/],
  ['candidate tile metadata', f => f.p.tiles.manifest, d => { d.metadata.notFinal = true; d.metadata.maskMethod = 'nearest-neighbour'; }, 'TILE_BINDING', /non-production/],
  ['experimental runtime report', f => f.p.runtime.reports[0], d => { d.classification = 'experiment'; }, 'RUNTIME_REPORT', /Experimental/],
  ['DEV lab renamed production', f => f.p.runtime.reports[0], d => { d.scene.entrypoint = 'http://localhost:5173/?campaignTileLab=1'; }, 'RUNTIME_REPORT', /Experimental/],
  ['runtime from stale collision hash', f => f.p.runtime.reports[0], d => { d.binding.collisionSha256 = '0'.repeat(64); }, 'RUNTIME_REPORT', /collisionSha256/],
  ['runtime from stale build', f => f.p.runtime.reports[0], d => { d.binding.runtimeBuildSha256 = '0'.repeat(64); }, 'RUNTIME_REPORT', /runtimeBuildSha256/],
  ['runtime simulated input', f => f.p.runtime.reports[0], d => { d.execution.mode = 'simulation'; }, 'RUNTIME_REPORT', /real input/],
  ['runtime wrong wall clock', f => f.p.runtime.reports[0], d => { d.execution.wallClockMs = 1; }, 'RUNTIME_REPORT', /duration mismatch/],
  ['runtime reversed time', f => f.p.runtime.reports[0], d => { d.execution.finishedAt = '2026-11-26T00:00:00Z'; }, 'RUNTIME_REPORT', /wall-clock/],
  ['runtime failed extra check', f => f.p.runtime.reports[0], d => { d.checks.push({ id: 'extra', status: 'failed', observed: { x: 1 }, evidence: [] }); }, 'RUNTIME_REPORT', /Every supplied/],
  ['runtime pending check', f => f.p.runtime.reports[0], d => { d.checks[0].status = 'pending'; }, 'RUNTIME_REPORT', /Every supplied/],
  ['runtime missing screenshot/log hash', f => f.p.runtime.reports[0], d => { d.checks[0].evidence[0].sha256 = '0'.repeat(64); }, 'RUNTIME_REPORT', /SHA-256 mismatch/],
  ['dual actor duplicate identity', f => f.p.runtime.reports[0], d => { const c = d.checks.find(c => c.id.startsWith('dual-actor:')); c.actors[1].id = 'player'; }, 'RUNTIME_REPORT', /duplicate/],
  ['empty route requirements', f => f.p.runtime.plan, d => { d.routes = []; }, 'RUNTIME_PLAN', /routes/],
  ['empty collision requirements', f => f.p.runtime.plan, d => { d.collisionCaseIds = []; }, 'RUNTIME_PLAN', /nonempty/],
  ['empty retry requirements', f => f.p.runtime.plan, d => { d.dynamicCaseIds = []; }, 'RUNTIME_PLAN', /nonempty/],
]) test(`rejects ${name}`, async t => {
  const f = await fixture(t); await f.update(field(f), change); waiting(await f.evaluate(), code, pattern);
});

for (const category of ['occlusion:canopy:back-to-front', 'dual-actor:back-to-front', 'route:branch-return', 'collision:wall-and-door', 'dynamic:gate:retry', 'traversal:vertical']) {
  test(`coverage cannot omit ${category}`, async t => {
    const f = await fixture(t);
    await f.update(f.p.runtime.reports[0], d => { d.checks = d.checks.filter(c => c.id !== category); });
    waiting(await f.evaluate(), 'RUNTIME_COVERAGE', new RegExp(category));
  });
}

test('changing source image and updating selection still invalidates old human approvals', async t => {
  const f = await fixture(t), review = f.manifest.reviews[0];
  const newBytes = await sharp({ create: { width: 4, height: 4, channels: 3, background: '#ff0000' } }).png().toBuffer();
  Object.assign(review.source, await f.bytes(review.source.path, newBytes));
  await f.update(f.manifest.candidateIndex, d => { d.candidates[0].sha256 = review.source.sha256; d.candidates[0].bytes = newBytes.length; });
  const report = await f.evaluate();
  assert.ok(!report.issues.some(i => i.code === 'REVIEW_SOURCE'), JSON.stringify(report.issues));
  waiting(report, 'REVIEW_APPROVAL', /sourceSha256/);
});

test('source file drift without hash refresh is rejected', async t => {
  const f = await fixture(t);
  await f.bytes(f.manifest.reviews[0].source.path, Buffer.from('drift'));
  waiting(await f.evaluate(), 'REVIEW_SOURCE', /SHA-256 mismatch/);
});

test('tile verification failures cannot be overridden by passed report flags', async t => {
  const f = await fixture(t);
  await f.bytes('tiles/colour/r00-c00.png', Buffer.from('corrupt'));
  const report = await f.evaluate();
  waiting(report, 'TILE_VERIFY'); assert.equal(report.technical.status, 'failed');
});

test('actual HD source pixels must match tiles even if source file hashes are rewritten', async t => {
  const f = await fixture(t);
  const newHigh = await sharp({ create: { width: 8, height: 8, channels: 3, background: '#00ff00' } }).png().toBuffer();
  Object.assign(f.p.highResolution.image, await f.bytes('high.png', newHigh));
  await f.update(f.p.tiles.manifest, d => { d.sources.map.sha256 = f.p.highResolution.image.sha256; });
  const report = await f.evaluate();
  assert.equal(report.technical.status, 'passed'); // Existing verify checks reconstruction, not source file bytes.
  waiting(report, 'TILE_BINDING', /Actual map source pixels/);
});

test('unsafe evidence paths and corrupt original approval records are rejected', async t => {
  const f = await fixture(t);
  f.manifest.reviews[0].approvals.user.path = '../outside.json';
  waiting(await f.evaluate(), 'REVIEW_APPROVAL', /safe repository-relative/);
  f.manifest.reviews[0].approvals.user.path = 'review-01-user.json';
  await f.bytes(f.evidence.path, Buffer.from('tampered approval source'));
  waiting(await f.evaluate(), 'REVIEW_APPROVAL', /SHA-256 mismatch/);
});

test('legacy candidate report PASS cannot substitute for production evidence', async t => {
  const f = await fixture(t);
  Object.assign(f.p.runtime.reports[0], await f.json('runtime-report.json', {
    status: 'PASS', classification: 'candidate runtime evidence only; not M04 acceptance', url: 'http://localhost:5173/?campaignTileLab=1', checks: [{ result: 'PASS' }],
  }));
  waiting(await f.evaluate(), 'RUNTIME_REPORT', /campaign-runtime-report/);
});

test('CLI distinguishes bad input from production waiting and validates arguments', async t => {
  const f = await workspace(t);
  await f.bytes('broken.json', Buffer.from('{'));
  for (const args of [[], ['check'], ['check', '--manifest', 'x', '--manifest', 'y'], ['check', '--manifest', 'x', '--skip-runtime', 'true'],
    ['check', '--manifest', join(f.root, 'broken.json')]]) {
    const result = run(...args);
    assert.equal(result.status, 2, result.stdout + result.stderr);
    assert.equal(JSON.parse(result.stdout).production.passed, false);
  }
  const result = run('--help'); assert.equal(result.status, 0); assert.match(result.stdout, /C03 is deferred/);
});

for (const name of ['%63ampaignTileLab', '%63ampaignLab']) {
  test(`review regression: rejects decoded experimental query ${name}`, async t => {
    const f = await fixture(t);
    await f.update(f.p.runtime.reports[0], d => { d.scene.entrypoint = `http://127.0.0.1:4179/?${name}=1`; });
    waiting(await f.evaluate(), 'RUNTIME_REPORT', /Experimental/);
  });
}

test('review regression: decodes real mask and rejects 18 uncovered white pixels despite declared zero', async t => {
  const f = await fixture(t);
  // Retain the exact original three boxes, even after the positive fixture is repaired.
  await f.update(f.p.mask.groups, d => {
    d.groups.forEach((group, i) => { group.pixelBounds = { x: i, y: i, width: 2, height: 2 }; });
  });
  const groupDoc = await f.load(f.p.mask.groups);
  const { data, info } = await sharp(await readFile(join(f.root, f.p.mask.image.path))).raw().toBuffer({ resolveWithObject: true });
  const actual = { white: 0, uncovered: 0, multiplyCovered: 0 };
  for (let y = 0; y < info.height; y++) for (let x = 0; x < info.width; x++) {
    if (data[(y * info.width + x) * info.channels] !== 255) continue;
    actual.white++;
    const owners = groupDoc.groups.filter(({ pixelBounds: b }) => x >= b.x && x < b.x + b.width && y >= b.y && y < b.y + b.height).length;
    if (owners === 0) actual.uncovered++;
    if (owners > 1) actual.multiplyCovered++;
  }
  assert.deepEqual(actual, { white: 22, uncovered: 18, multiplyCovered: 2 });
  assert.equal((await f.load(f.p.mask.provenance)).unassignedWhitePixels, 0);
  // Refresh all downstream bindings to isolate the geometric false PASS from stale hashes.
  await refreshGroupBindings(f);
  const report = await f.evaluate();
  waiting(report, 'MASK_PROVENANCE', /18.*unassigned/);
  assert.equal(report.technical.status, 'passed');
  assert.equal(report.maskOwnership.outsideAllBoundsWhitePixels, 18);
  assert.equal(report.maskOwnership.multipleBoundsWhitePixels, 2);
});

async function refreshGroupBindings(f) {
  await f.update(f.p.mask.provenance, d => { d.binding.occlusionGroupsSha256 = f.p.mask.groups.sha256; });
  await f.update(f.p.runtime.plan, d => { d.binding.occlusionGroupsSha256 = f.p.mask.groups.sha256; });
  for (const ref of [...Object.values(f.p.approvals), ...f.p.runtime.reports]) {
    await f.update(ref, d => {
      d.binding.occlusionGroupsSha256 = f.p.mask.groups.sha256;
      if ('runtimePlanSha256' in d.binding) d.binding.runtimePlanSha256 = f.p.runtime.plan.sha256;
    });
  }
}

test('decoded experimental query value also cannot bypass entrypoint validation', async t => {
  const f = await fixture(t);
  await f.update(f.p.runtime.reports[0], d => { d.scene.entrypoint = 'http://localhost/?%63ampaign%54ileLab=%31'; });
  waiting(await f.evaluate(), 'RUNTIME_REPORT', /Experimental/);
});

test('runtime entrypoint must parse as a URL', async t => {
  const f = await fixture(t);
  await f.update(f.p.runtime.reports[0], d => { d.scene.entrypoint = 'not a URL'; });
  waiting(await f.evaluate(), 'RUNTIME_REPORT', /Invalid URL/);
});

test('exact rectangle ownership rejects multiply assigned actual white pixels', async t => {
  const f = await fixture(t);
  await f.update(f.p.mask.groups, d => { d.groups[0].pixelBounds.height = 4; }); // overlap row 3
  await refreshGroupBindings(f);
  const report = await f.evaluate();
  waiting(report, 'MASK_PROVENANCE', /3 multiply assigned/);
  assert.equal(report.maskOwnership.outsideAllBoundsWhitePixels, 0);
  assert.equal(report.maskOwnership.multiplyAssignedWhitePixels, 3);
});

test('shared half-open rectangle edges and black-only box overlap do not create duplicate owners', async t => {
  const f = await fixture(t);
  await f.update(f.p.mask.groups, d => {
    // The existing horizontal strips share edges. Add a group on black pixel (1,0),
    // inside the roof box: box overlap alone must not be treated as mask overlap.
    d.groups.push({ id: 'black-pixel', type: 'roof', pixelBounds: { x: 1, y: 0, width: 1, height: 1 }, depthAnchorY: 150 });
  });
  await refreshGroupBindings(f);
  const report = await f.evaluate();
  assert.deepEqual(report.issues, []);
  assert.equal(report.maskOwnership.whitePixels, 22);
  assert.equal(report.maskOwnership.multiplyAssignedWhitePixels, 0);
});

for (const semantics of [null, 'polygon']) test(`bounding boxes cannot certify unspecified/unsupported ownership (${semantics})`, async t => {
  const f = await fixture(t);
  await f.update(f.p.mask.groups, d => {
    if (semantics === null) delete d.ownership;
    else d.ownership = { kind: semantics };
  });
  await refreshGroupBindings(f);
  const report = await f.evaluate();
  waiting(report, 'MASK_PROVENANCE', /ownership semantics required/);
  assert.equal(report.maskOwnership.status, 'waiting');
  assert.equal(report.maskOwnership.outsideAllBoundsWhitePixels, 0);
  assert.equal(report.maskOwnership.multiplyAssignedWhitePixels, undefined);
});

test('plan-only edits invalidate old runtime reports but not human asset approvals', async t => {
  const f = await fixture(t);
  const approvalBytes = await Promise.all(Object.values(f.p.approvals).map(ref => readFile(join(f.root, ref.path))));
  await f.update(f.p.runtime.plan, d => { d.note = 'nonvisual coverage clarification'; });
  const stale = await f.evaluate();
  waiting(stale, 'RUNTIME_REPORT', /runtimePlanSha256/);
  assert.ok(!stale.issues.some(i => i.code === 'PRODUCTION_APPROVAL'));
  assert.equal(stale.milestones.M03.status, 'passed');
  await f.update(f.p.runtime.reports[0], d => { d.binding.runtimePlanSha256 = f.p.runtime.plan.sha256; });
  assert.deepEqual((await f.evaluate()).issues, []);
  assert.deepEqual(await Promise.all(Object.values(f.p.approvals).map(ref => readFile(join(f.root, ref.path)))), approvalBytes);
});

test('adding a pure runtime test case requires new evidence but no new art approval', async t => {
  const f = await fixture(t);
  await f.update(f.p.runtime.plan, d => { d.collisionCaseIds.push('second-door'); });
  await f.update(f.p.runtime.reports[0], d => { d.binding.runtimePlanSha256 = f.p.runtime.plan.sha256; });
  const missing = await f.evaluate();
  waiting(missing, 'RUNTIME_COVERAGE', /collision:second-door/);
  assert.ok(!missing.issues.some(i => i.code === 'PRODUCTION_APPROVAL'));
  await f.update(f.p.runtime.reports[0], d => {
    d.checks.push({ id: 'collision:second-door', status: 'passed', observed: { synthetic: true }, evidence: [f.evidence] });
  });
  assert.deepEqual((await f.evaluate()).issues, []);
});

test('nonvisual build edits need a current runtime report, not renewed asset approvals', async t => {
  const f = await fixture(t);
  Object.assign(f.p.runtime.build, await f.bytes(f.p.runtime.build.path, Buffer.from('synthetic-build instrumentation-only change')));
  await f.update(f.p.runtime.plan, d => { d.binding.runtimeBuildSha256 = f.p.runtime.build.sha256; });
  const stale = await f.evaluate();
  waiting(stale, 'RUNTIME_REPORT', /runtimeBuildSha256/);
  assert.ok(!stale.issues.some(i => i.code === 'PRODUCTION_APPROVAL'));
  await f.update(f.p.runtime.reports[0], d => {
    d.binding.runtimeBuildSha256 = f.p.runtime.build.sha256;
    d.binding.runtimePlanSha256 = f.p.runtime.plan.sha256;
  });
  assert.deepEqual((await f.evaluate()).issues, []);
});

for (const key of ['collision', 'spawns']) test(`changed ${key} data still expires asset approval and runtime binding`, async t => {
  const f = await fixture(t);
  await f.update(f.p[key], d => { d.data.updatedSyntheticCoordinates = true; });
  const report = await f.evaluate();
  const field = key === 'collision' ? 'collisionSha256' : 'spawnSha256';
  waiting(report, 'PRODUCTION_APPROVAL', new RegExp(field));
  waiting(report, 'RUNTIME_REPORT', new RegExp(field));
});

test('the same real-person identity may provide both user and art review roles', async t => {
  const f = await fixture(t);
  for (const approvals of [...f.manifest.reviews.map(r => r.approvals), f.p.approvals]) {
    for (const ref of Object.values(approvals)) await f.update(ref, d => { d.reviewer.id = 'same-synthetic-human'; });
  }
  assert.deepEqual((await f.evaluate()).issues, []);
});

async function usePolygonGroups(f, change = () => {}) {
  await f.update(f.p.mask.groups, d => {
    d.ownership = { kind: 'mask-intersect-polygons' };
    for (const group of d.groups) {
      const b = group.pixelBounds;
      group.polygon = [[b.x, b.y], [b.x + b.width, b.y], [b.x + b.width, b.y + b.height], [b.x, b.y + b.height]];
    }
    change(d);
  });
  await refreshGroupBindings(f);
}

test('polygon RED: actual polygon partition can certify unchanged mask pixels', async t => {
  const f = await fixture(t);
  await usePolygonGroups(f);
  const report = await f.evaluate();
  assert.deepEqual(report.issues, []);
  assert.equal(report.maskOwnership.semantics, 'mask-intersect-polygons');
  assert.equal(report.maskOwnership.whitePixels, 22);
  assert.equal(report.maskOwnership.unassignedWhitePixels, 0);
  assert.equal(report.maskOwnership.multiplyAssignedWhitePixels, 0);
});

test('polygon RED: concave cutout cannot be claimed by its full bounding box', async t => {
  const f = await fixture(t);
  await usePolygonGroups(f, d => {
    // Full bbox remains [0,8)x[0,3), but the concave notch removes white (4,1),
    // (7,1), (5,2). The other two groups still cover rows 3..7.
    d.groups[0].polygon = [[0,0], [8,0], [8,1], [4,1], [4,3], [0,3]];
  });
  const report = await f.evaluate();
  waiting(report, 'MASK_PROVENANCE', /3 unassigned white pixels/);
  assert.equal(report.maskOwnership.unassignedWhitePixels, 3);
  assert.equal(report.maskOwnership.multiplyAssignedWhitePixels, 0);
});

let runtimeModule;
async function loadRuntime() {
  runtimeModule ??= (async () => {
    const { default: ts } = await import('typescript');
    const source = await readFile(resolve(REPOSITORY_ROOT, 'src/gameplay/level/campaign-occlusion.ts'), 'utf8');
    const compiled = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 } }).outputText;
    return import(`data:text/javascript;base64,${Buffer.from(compiled).toString('base64')}`);
  })();
  return runtimeModule;
}

const polygonGroups = polygons => polygons.map((polygon, i) => ({ id: `polygon-${i}`, polygon }));
const mask8 = (white = []) => {
  const pixels = Buffer.alloc(64);
  for (const [x, y] of white) pixels[y * 8 + x] = 255;
  return { width: 8, height: 8, pixels };
};

// Obtain the owner from the REAL extractor, without duplicating containsPixel.
// A one-white-pixel tile makes its fragment groupId (or rejection) unambiguous.
async function runtimeOwnerAt(groups, x, y) {
  const { extractTileOcclusion } = await loadRuntime();
  const tile = { row: Math.floor(y / 2), col: Math.floor(x / 2), width: 2, height: 2 };
  const pixels = new Uint8Array(4); pixels[(y % 2) * 2 + x % 2] = 255;
  try {
    const fragments = extractTileOcclusion({ width: 8, height: 8, worldBounds },
      { ...tile, channels: 4, pixels: new Uint8Array(16).fill(255) }, { ...tile, pixels },
      groups.map(g => ({ ...g, depthAnchorY: 4 })));
    return { kind: 'owned', groupId: fragments[0].groupId };
  } catch (error) {
    if (/Unassigned white pixel/.test(error.message)) return { kind: 'unassigned' };
    if (/White pixel claimed by multiple groups/.test(error.message)) return { kind: 'multiple' };
    throw error;
  }
}

const polygonCases = [
  ['concave partition', [
    [[0,0],[8,0],[8,3],[3,3],[3,8],[0,8]], [[3,3],[8,3],[8,8],[3,8]],
  ]],
  ['shared edge through pixel centres', [
    [[0,0],[3.5,0],[3.5,8],[0,8]], [[3.5,0],[8,0],[8,8],[3.5,8]],
  ]],
  ['shared diagonal through centres and tile corners', [
    [[0,0],[8,0],[8,8]], [[0,0],[8,8],[0,8]],
  ]],
  ['fractional vertices and horizontal boundary centres', [
    [[0.5,0.5],[7.5,0.5],[7.5,7.5],[0.5,7.5]],
  ]],
  ['overlap and unassigned pixels together', [
    [[0,0],[5,0],[5,5],[0,5]], [[3,3],[7,3],[7,7],[3,7]],
  ]],
  ['nonconvex fractional polygon with reversed winding', [
    [[0.5,0.5],[7.5,0.5],[7.5,3.5],[4.5,2.5],[5.5,7.5],[0.5,7.5]].reverse(),
  ]],
  ['repeated closing vertex and image boundary', [
    [[0,0],[8,0],[8,8],[0,8],[0,0]],
  ]],
];

for (const [name, polygons] of polygonCases) test(`polygon/runtime parity: ${name}`, async () => {
  const groups = polygonGroups(polygons);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    const original = mask8([[x,y]]);
    const before = Buffer.from(original.pixels);
    const result = analyzePolygonMaskOwnership(original, groups);
    const expected = await runtimeOwnerAt(groups, x, y);
    assert.equal(result.whitePixels, 1);
    assert.equal(result.unassignedWhitePixels, Number(expected.kind === 'unassigned'), `${name} (${x},${y})`);
    assert.equal(result.multiplyAssignedWhitePixels, Number(expected.kind === 'multiple'), `${name} (${x},${y})`);
    if (expected.kind === 'owned') assert.deepEqual(Object.entries(result.groupWhitePixels).filter(([, n]) => n > 0), [[expected.groupId, 1]]);
    assert.deepEqual(original.pixels, before, 'Never trim original white pixels');
  }
});

test('polygon half-open boundaries have explicit expected owners, invariant under winding', () => {
  const left = [[0,0],[3.5,0],[3.5,8],[0,8]], right = [[3.5,0],[8,0],[8,8],[3.5,8]];
  for (const polygons of [[left,right], [left.slice().reverse(),right.slice().reverse()]]) {
    const result = analyzePolygonMaskOwnership(mask8([[3,0],[3,3],[3,7]]), polygonGroups(polygons));
    assert.deepEqual(result.groupWhitePixels, { 'polygon-0': 0, 'polygon-1': 3 });
    assert.equal(result.multiplyAssignedWhitePixels, 0);
  }
  const mask = mask8(); mask.pixels.fill(255);
  const result = analyzePolygonMaskOwnership(mask, polygonGroups([[[0.5,0.5],[7.5,0.5],[7.5,7.5],[0.5,7.5]]]));
  assert.equal(result.groupWhitePixels['polygon-0'], 49);
  assert.equal(result.unassignedWhitePixels, 15);
});

const invalidPolygons = [
  ['NaN', [[0,0],[NaN,0],[0,8]]], ['positive infinity', [[0,0],[8,Infinity],[0,8]]],
  ['negative infinity', [[0,0],[-Infinity,0],[0,8]]], ['string coordinate', [[0,0],['8',0],[0,8]]],
  ['null coordinate', [[0,0],[8,null],[0,8]]], ['missing coordinate', [[0,0],[8],[0,8]]],
  ['extra coordinate', [[0,0],[8,0,3],[0,8]]], ['outside left', [[-0.1,0],[8,0],[0,8]]],
  ['outside right', [[0,0],[8.1,0],[0,8]]], ['outside bottom', [[0,0],[8,0],[0,8.1]]],
  ['too few vertices', [[0,0],[8,8]]], ['collinear zero area', [[0,0],[4,4],[8,8]]],
  ['repeated point zero area', [[1,1],[1,1],[1,1]]], ['zero signed area bow tie', [[0,0],[8,8],[0,8],[8,0]]],
];
for (const [name, polygon] of invalidPolygons) test(`polygon geometry rejects ${name}, as does runtime`, async () => {
  const groups = polygonGroups([polygon]);
  assert.throws(() => analyzePolygonMaskOwnership(mask8([[0,0]]), groups), /Degenerate polygon|Polygon vertex invalid/);
  await assert.rejects(runtimeOwnerAt(groups, 0, 0), /Degenerate polygon|Polygon vertex invalid/);
});

test('polygon input never coerces missing polygon, duplicate ID or nonbinary mask', () => {
  assert.throws(() => analyzePolygonMaskOwnership(mask8(), [{ id: 'roof' }]), /Degenerate polygon/);
  const groups = polygonGroups([[[0,0],[8,0],[0,8]]]);
  assert.throws(() => analyzePolygonMaskOwnership(mask8(), [groups[0], groups[0]]), /duplicate/);
  const mask = mask8(); mask.pixels[0] = 128;
  assert.throws(() => analyzePolygonMaskOwnership(mask, groups), /Non-binary/);
});

test('polygon gate accepts no bbox and never uses a stale tiny bbox to clip polygons', async t => {
  const f = await fixture(t);
  await usePolygonGroups(f, d => {
    delete d.groups[0].pixelBounds;
    d.groups[1].pixelBounds = { x: 0, y: 0, width: 1, height: 1 };
  });
  const report = await f.evaluate();
  assert.deepEqual(report.issues, []);
  assert.equal(report.maskOwnership.whitePixels, 22);
  assert.equal(report.maskOwnership.unassignedWhitePixels, 0);
});

test('polygon gate rejects duplicated white-pixel ownership even when bboxes do not overlap', async t => {
  const f = await fixture(t);
  await usePolygonGroups(f, d => {
    d.groups[0].polygon = [[0,0],[8,0],[8,4],[0,4]];
  });
  const report = await f.evaluate();
  waiting(report, 'MASK_PROVENANCE', /3 multiply assigned white pixels/);
  assert.equal(report.maskOwnership.unassignedWhitePixels, 0);
  assert.equal(report.maskOwnership.multiplyAssignedWhitePixels, 3);
});

for (const [name, change, pattern] of [
  ['missing vertices', g => { delete g.polygon; }, /Degenerate polygon/],
  ['zero area', g => { g.polygon = [[0,0],[4,1],[8,2]]; }, /Degenerate polygon/],
  ['nonfinite JSON coordinate', g => { g.polygon[0][0] = NaN; }, /Polygon vertex invalid/],
]) test(`polygon gate rejects ${name} despite a valid bbox`, async t => {
  const f = await fixture(t);
  await usePolygonGroups(f, d => change(d.groups[0]));
  waiting(await f.evaluate(), 'MASK_PROVENANCE', pattern);
});

async function extractAnchorFragment(pixelY, MaskArray = Uint8Array) {
  const { extractTileOcclusion } = await loadRuntime();
  const tile = { row: 0, col: 0, width: 2, height: 2 };
  return extractTileOcclusion({ width: 8, height: 8, worldBounds },
    { ...tile, channels: 4, pixels: new Uint8Array(16).fill(255) },
    { ...tile, pixels: new MaskArray([255, 0, 0, 0]) },
    [{ id: 'roof', polygon: [[0,0],[8,0],[8,8],[0,8]], depthAnchorY: pixelY }]);
}

test('review-fix RED: world bottom depth anchor matches inclusive runtime endpoint', async t => {
  const anchor = worldBounds.y + worldBounds.height;
  const pixelY = (anchor - worldBounds.y) * 8 / worldBounds.height;
  assert.equal(pixelY, 8);
  const fragments = await extractAnchorFragment(pixelY);
  assert.equal(fragments.length, 1);
  assert.equal(fragments[0].whitePixels, 1);
  assert.equal(fragments[0].depthAnchorY, anchor);
  const f = await fixture(t);
  await usePolygonGroups(f, d => { d.groups[0].depthAnchorY = anchor; });
  assert.deepEqual((await f.evaluate()).issues, []);
});

test('review-fix RED: Uint8ClampedArray retains runtime-compatible mask ownership', async () => {
  const groups = polygonGroups([[[0,0],[8,0],[8,8],[0,8]]]);
  const baseline = mask8([[0,0]]);
  const pixels = new Uint8ClampedArray(baseline.pixels);
  const before = pixels.slice();
  const fragments = await extractAnchorFragment(4, Uint8ClampedArray);
  assert.equal(fragments.length, 1);
  assert.equal(fragments[0].groupId, 'roof');
  assert.equal(fragments[0].whitePixels, 1);
  assert.deepEqual(analyzePolygonMaskOwnership({ ...baseline, pixels }, groups), analyzePolygonMaskOwnership(baseline, groups));
  assert.deepEqual(pixels, before);
});

for (const semantics of ['mask-intersect-pixel-bounds', 'mask-intersect-polygons']) {
  for (const [anchor, pixelY] of [[80, 0], [80.25, 0.0025], [480, 4], [879.75, 7.9975], [880, 8]]) {
    test(`review-fix depth conversion: ${semantics} world ${anchor} to pixel ${pixelY}`, async t => {
      // Nonzero x/y origin and 100 world units per pixel; assert both the
      // conversion and actual nonempty runtime fragment's world-space result.
      assert.equal(worldBounds.y, 80);
      assert.equal(worldBounds.height / 8, 100);
      assert.equal((anchor - worldBounds.y) * 8 / worldBounds.height, pixelY);
      const fragments = await extractAnchorFragment(pixelY);
      assert.equal(fragments.length, 1);
      assert.equal(fragments[0].whitePixels, 1);
      assert.deepEqual(fragments[0].worldBounds, { x: 40, y: 80, width: 100, height: 100 });
      assert.equal(fragments[0].depthAnchorY, anchor);
      const f = await fixture(t);
      if (semantics === 'mask-intersect-polygons') await usePolygonGroups(f);
      await f.update(f.p.mask.groups, d => { d.groups[0].depthAnchorY = anchor; });
      await refreshGroupBindings(f);
      const report = await f.evaluate();
      assert.deepEqual(report.issues, []);
      assert.equal(report.maskOwnership.status, 'passed');
    });
  }
}

for (const [name, anchor] of [
  ['below lower endpoint', 79.75], ['negative world Y', -1], ['above upper endpoint', 880.25],
  ['NaN', NaN], ['positive infinity', Infinity], ['negative infinity', -Infinity],
]) test(`review-fix depth rejects ${name} in both gate and runtime`, async t => {
  const pixelY = (anchor - worldBounds.y) * 8 / worldBounds.height;
  await assert.rejects(extractAnchorFragment(pixelY), /Invalid depth anchor/);
  const f = await fixture(t);
  await usePolygonGroups(f, d => { d.groups[0].depthAnchorY = anchor; });
  // JSON has no NaN/Infinity literals: JSON.stringify serializes them as null.
  // The file-facing gate must reject that null, while runtime receives the
  // actual nonfinite number above. Both reject rather than coerce to zero.
  waiting(await f.evaluate(), 'MASK_PROVENANCE', /depth anchor is outside world bounds/);
});

test('review-fix depth rejects overflowing JSON number and missing/string anchors', async t => {
  const f = await fixture(t);
  await usePolygonGroups(f);
  for (const mode of ['overflow', 'missing', 'string']) {
    const doc = await f.load(f.p.mask.groups);
    doc.groups[0].depthAnchorY = mode === 'overflow' ? 'overflow-sentinel' : '80';
    if (mode === 'missing') delete doc.groups[0].depthAnchorY;
    let bytes = JSON.stringify(doc);
    if (mode === 'overflow') bytes = bytes.replace('"overflow-sentinel"', '1e400');
    Object.assign(f.p.mask.groups, await f.bytes(f.p.mask.groups.path, Buffer.from(bytes)));
    await refreshGroupBindings(f);
    waiting(await f.evaluate(), 'MASK_PROVENANCE', /depth anchor is outside world bounds/);
  }
});

test('review-fix byte-array support preserves strict binary/length checks and rejects nonbyte arrays', async () => {
  const { extractTileOcclusion } = await loadRuntime();
  const groups = [{ id: 'roof', polygon: [[0,0],[8,0],[8,8],[0,8]], depthAnchorY: 4 }];
  const tile = { row: 0, col: 0, width: 2, height: 2 };
  const runtime = pixels => extractTileOcclusion({ width: 8, height: 8, worldBounds },
    { ...tile, channels: 4, pixels: new Uint8Array(16).fill(255) }, { ...tile, pixels }, groups);
  for (const ArrayType of [Uint8Array, Uint8ClampedArray]) {
    const pixels = new ArrayType(64); pixels[0] = 128;
    assert.throws(() => analyzePolygonMaskOwnership({ width: 8, height: 8, pixels }, groups), /Non-binary/);
    assert.throws(() => runtime(new ArrayType([128,0,0,0])), /Non-binary/);
    assert.throws(() => analyzePolygonMaskOwnership({ width: 8, height: 8, pixels: new ArrayType(63) }, groups), /byte length or encoding/);
    assert.throws(() => runtime(new ArrayType(3)), /byte length or encoding/);
  }
  for (const ArrayType of [Array, Uint16Array, Float32Array, Int8Array]) {
    assert.throws(() => analyzePolygonMaskOwnership({ width: 8, height: 8, pixels: new ArrayType(64) }, groups), /byte length or encoding/);
    assert.throws(() => runtime(new ArrayType(4)), /byte length or encoding/);
  }
});

test('review-fix clamped subarray respects byte offset and does not mutate backing bytes', async () => {
  const groups = polygonGroups([[[0,0],[8,0],[8,8],[0,8]]]);
  const storage = new Uint8ClampedArray(70).fill(99);
  const pixels = storage.subarray(3, 67); pixels.fill(0); pixels[0] = 255; pixels[63] = 255;
  const before = storage.slice();
  const result = analyzePolygonMaskOwnership({ width: 8, height: 8, pixels }, groups);
  assert.deepEqual(result, analyzePolygonMaskOwnership({ width: 8, height: 8, pixels: Uint8Array.from(pixels) }, groups));
  assert.equal(result.whitePixels, 2);
  assert.equal(result.unassignedWhitePixels, 0);
  assert.equal(result.multiplyAssignedWhitePixels, 0);
  assert.deepEqual(storage, before);
});
