import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
const out = dirname(fileURLToPath(import.meta.url)), root = resolve(out, '../../../..');
const hash = b => createHash('sha256').update(b).digest('hex');
const read = p => readFile(resolve(root, p)), json = async p => JSON.parse(await read(p));
const prefix = 'tasks/campaign-refactor/evidence/2026-11-29/';
const runtime = await json(prefix + 'bell-stair-runtime-03/verification.json');
const ui = await json(prefix + 'encounter-space-page-02/verification.json');
const unit = await json(prefix + 'bell-stair-unit/run-004.execution.json');
const geometry = await json(prefix + 'bell-space-geometry-02/verification.json');
assert.equal(runtime.status, 'PASS'); assert.equal(runtime.checks.length, 9); assert.equal(runtime.samples.length, 298);
assert.equal(ui.status, 'PASS'); assert.equal(ui.checks.length, 6);
for (const r of [runtime, ui]) {
  assert.equal(r.launchInfo.profileRemoved, true);
  assert.deepEqual(r.browserErrors ?? r.errors, []);
  for (const b of [...r.sources, ...r.sourceBindings]) assert.equal(hash(await read(b.path)), b.sha256, b.path);
}
assert.equal(unit.status, 'GREEN'); assert.equal(unit.exitCode, 0);
assert.equal(unit.candidate.passed + unit.existingInterior.passed, 110);
assert.equal(unit.oldRedAndBriefBytesUnchanged, true);
for (const b of unit.sourceHashesAfter) assert.equal(hash(await read(b.path)), b.sha256, b.path);
assert.equal(geometry.status, 'PASS_WITH_RETAINED_COUNTEREXAMPLES');
assert.equal(geometry.phases.length, 6); assert.equal(geometry.counterexamples.length, 2);
for (const b of geometry.sourceBindings) assert.equal(hash(await read(b.path)), b.sha256, b.path);
const bindings = [];
for (const path of [prefix + 'bell-stair-space-v1.json', prefix + 'bell-stair-space-v1.md', prefix + 'encounter-space-bell-v1.json',
  prefix + 'encounter-space-gate-archive-v1.json', prefix + 'encounter-space-gate-archive-v1.md',
  prefix + 'encounter-space-temple-bell-review-v1.json', prefix + 'encounter-space-temple-bell-review-v1.md',
  prefix + 'encounter-space-renderer-independent.md', prefix + 'bell-stair-unit/run-004.execution.json',
  prefix + 'bell-stair-runtime-03/verification.json', prefix + 'encounter-space-page-02/verification.json', prefix + 'bell-space-geometry-02/verification.json',
  'tasks/campaign-refactor/active-execution.md', 'tasks/campaign-refactor/plan.md', 'tasks/campaign-refactor/todo.md',
  'tasks/campaign-refactor/execution-2026-11-29.md', 'tasks/campaign-refactor/review-2026-11-28/index.html', 'tools/build-campaign-review.mjs']) {
  bindings.push({ path, sha256: hash(await read(path)) });
}
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
const report = { createdAt: new Date().toISOString(), classification: 'progress', previousTurnClassification: 'progress',
  goalStatusObserved: 'active', consecutiveBlockedTurns: 0, complete: false,
  branch: git('branch', '--show-current'), head: git('rev-parse', 'HEAD'), remoteObserved: git('ls-remote', 'origin', 'refs/heads/codex/story-campaign'),
  workingTreeStatus: git('status', '--short', '--branch'), committedOrPushed: false,
  results: { unitTests: '110/110', stairHeadless: '9/9', stairSamples: 298, phasePageQA: '6/6',
    bellGeometryPhases: 6, retainedBellCounterexamples: 2, allCurrentBindingsMatch: true },
  retainedLimits: ['M01-M04 not accepted', 'World6144 unapproved', 'No approved HD master or production16+16',
    'Door pillar-cover baseline gap7px; proposed recess margin0.2598px per side',
    'Archive single-person bottlenecks; no real attack timing', 'Temple table-lamp pickup contact unresolved',
    'Bell mechanism sweeps not derived from one physical hammer; pillar and sheath contacts unresolved',
    'Layer-to-layer required visibility and persistent hazards unimplemented', 'External routes/herb-garden/side-key unresolved',
    'No B-G implementation acceptance'],
  approvals: { user: 'pending', art: 'pending', productionApproved: false, actualFirstTimePlayers: 0, required: 5 },
  desktopOrExistingBrowserUsed: false, sourceBindings: [...runtime.sources, ...ui.sources], bindings };
await writeFile(resolve(out, 'goal-progress-dynamic-space.json'), JSON.stringify(report, null, 2) + '\n', { flag: 'wx' });
console.log(JSON.stringify({ status: 'PASS', classification: report.classification, results: report.results,
  branch: report.branch, head: report.head, remote: report.remoteObserved, productionApproved: false }));
