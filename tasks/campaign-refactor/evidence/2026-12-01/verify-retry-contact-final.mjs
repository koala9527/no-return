// Final evidence audit for this increment only, never an A-G completion gate.
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
const hash = b => createHash('sha256').update(b).digest('hex');
const bindings = new Map();
async function bind(path, expected) {
  const b = await readFile(path), sha256 = hash(b);
  if (expected) assert.equal(sha256, expected, path);
  bindings.set(path, { path, sha256 }); return b;
}
const reports = [
  ['tasks/campaign-refactor/evidence/2026-11-29/gate-clearance-page-03/verification.json', 8],
  ['tasks/campaign-refactor/evidence/2026-11-29/temple-contact-page-01/qa-02/verification.json', 9],
  ['tasks/campaign-refactor/evidence/2026-12-01/image-review-qa-02/verification.json', 4],
];
for (const [path, count] of reports) {
  const d = JSON.parse(await bind(path));
  assert.equal(d.status, 'PASS'); assert.equal(d.checks.length, count);
  assert.equal((d.launchInfo ?? d.launch).profileRemoved, true);
  assert.deepEqual(d.browserErrors ?? d.errors, []);
  assert.equal(d.productionApproved, false);
  for (const s of [...(d.sources ?? []), ...(d.sourceBindings ?? [])]) await bind(s.path, s.sha256);
}
const independent = JSON.parse(await bind('tasks/campaign-refactor/evidence/2026-11-29/contact-v2-independent-review.json'));
assert.equal(independent.productionApproved, false); assert.equal(independent.inputsUnchanged, true);
for (const s of independent.sourceBindings) await bind(s.path, s.sha256);
for (const s of independent.inputs) await bind(s.path, s.after);
await bind('tasks/campaign-refactor/evidence/2026-11-29/contact-v2-independent-review.md');
const replay = JSON.parse(await bind('tasks/campaign-refactor/evidence/2026-12-01/gate-first-retreat-replay.json'));
assert.equal(replay.status, 'PASS'); await bind(replay.source.path, replay.source.sha256);
await bind('tasks/campaign-refactor/evidence/2026-12-01/replay-gate-first-retreat.mjs', replay.scriptSha256);
for (const v of [17, 18, 19, 20]) {
  const date = v === 20 ? '2026-12-01' : '2026-11-29';
  const prefix = `tasks/campaign-refactor/evidence/${date}/`;
  const d = JSON.parse(await bind(prefix + `blood-night-v${v}-result.json`));
  const request = JSON.parse(await bind(prefix + `blood-night-v${v}-request.json`));
  assert.equal(d.prompt, request.prompt); assert.equal(d.productionApproved, false);
  assert.equal(d.userReview, 'pending'); assert.equal(d.artReview, 'pending');
  assert.equal(d.highResolutionApproved, false); assert.equal(d.width, 1254); assert.equal(d.height, 1254);
  await bind(d.source, d.sha256);
  for (const s of d.inputs) await bind(s.path, s.sha256);
  const lineage = JSON.parse(await bind(prefix + `interior-v${v}-lineage.json`));
  assert.equal(lineage.status, 'PASS'); assert.equal(lineage.resultSha256, bindings.get(prefix + `blood-night-v${v}-result.json`).sha256);
  assert.equal(lineage.divisibleBy4, false);
  await bind(prefix + `visual-review-01-v${v}-independent.md`);
}
const packet = JSON.parse(await bind('tasks/campaign-refactor/review-2026-11-28/packet.json'));
assert.equal(packet.candidates.length, 10); assert.equal(packet.revisions.length, 20);
assert.equal(packet.firstTimePlayers.actualRecords.length, 0); assert.equal(packet.firstTimePlayers.required, 5);
assert.equal(packet.legacyEvidence.appliesToRevisions, false);
for (const d of [...packet.candidates, ...packet.revisions]) assert.equal(d.productionApproved, false);
const syntax = [];
for (const path of ['tools/build-campaign-review.mjs', 'tools/build-campaign-scale-study.mjs', 'tools/verify-review-image-retry.mjs',
  'tasks/campaign-refactor/evidence/2026-11-29/save-image-retry-result.mjs',
  'tasks/campaign-refactor/evidence/2026-11-29/verify-image-retry-lineage.mjs']) {
  await bind(path); const r = spawnSync(process.execPath, ['--check', path], { encoding: 'utf8', windowsHide: true });
  syntax.push({ path, exitCode: r.status, stdout: r.stdout, stderr: r.stderr }); assert.equal(r.status, 0);
}
const docs = ['tasks/campaign-refactor/active-execution.md', 'tasks/campaign-refactor/plan.md', 'tasks/campaign-refactor/todo.md',
  'tasks/campaign-refactor/execution-2026-12-01.md', 'design/validation/ink-maps-2026-11-20/README.md'];
for (const path of docs) await bind(path);
const git = args => execFileSync('git', args, { encoding: 'utf8', windowsHide: true }).trim();
const diff = spawnSync('git', ['diff', '--check', '--', ...docs], { encoding: 'utf8', windowsHide: true });
assert.equal(diff.status, 0);
const branch = git(['branch', '--show-current']), head = git(['rev-parse', 'HEAD']);
const remote = git(['ls-remote', 'origin', 'refs/heads/codex/story-campaign']);
assert.equal(branch, 'codex/story-campaign'); assert.equal(head, '9ca4c6b0b4f50280a38ac74ad594a5cfe0ea7adb');
assert.equal(remote.split(/\s+/)[0], head);
const report = { kind: 'incremental-image-contact-evidence-audit-not-production-completion', recordedAt: new Date().toISOString(),
  status: 'PASS', classification: 'progress', previousTurnClassification: 'progress', goalStatusObserved: 'active', complete: false,
  branch, head, remote, workingTreeStatus: git(['status', '--short', '--branch']), committedOrPushed: false,
  results: { gatePageChecks: 8, templePageChecks: 9, imagePageChecks: 4, revisions: 20,
    independentContactReview: independent.status, derivedDistanceReplay: replay.status },
  sourceBindings: [...bindings.values()], syntax, diffCheck: { exitCode: diff.status, stdout: diff.stdout, stderr: diff.stderr },
  approvals: { user: 'pending', art: 'pending', productionApproved: false, actualFirstTimePlayers: 0, requiredFirstTimePlayers: 5 },
  remaining: ['M01-M04 unaccepted; no approved world dimensions or HD master.',
    'No production16+16, collision/spawn/all-occlusion/full-route acceptance for revised art.',
    'v20 central paving and non-target roof repaint await human/art review.',
    'New gate landing/door frame and table lamp support require art and actual poses/heights.',
    'Gate attack engine still lacks wall occlusion; 170 reach remains a stress hypothesis.',
    'Bell single-hammer mechanism, pillar/sheath contact, persistent cross-layer hazard and external loops remain unfinished.',
    'B-G and real first-time-player gates retain full original scope/dependencies.'],
  computerUseOrExistingBrowserControlled: false };
await writeFile('tasks/campaign-refactor/evidence/2026-12-01/goal-progress-retry-contact.json', JSON.stringify(report, null, 2) + '\n', { flag: 'wx' });
console.log(JSON.stringify({ status: report.status, sourceBindings: bindings.size, classification: report.classification, complete: false }));
