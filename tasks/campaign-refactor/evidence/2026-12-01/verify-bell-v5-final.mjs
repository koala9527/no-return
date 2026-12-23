import fs from 'node:fs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

// Verify saved results and their exact sources; this is not a new playtest.
const root = fileURLToPath(new URL('../../../../', import.meta.url));
const base = 'tasks/campaign-refactor/evidence/2026-12-01/';
const review = 'tasks/campaign-refactor/review-2026-11-28/';
const bindings = new Map();
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
function bind(path, expected) {
  const bytes = fs.readFileSync(root + path), actual = sha(bytes);
  if (expected !== undefined) assert.equal(actual, expected, path);
  const prior = bindings.get(path);
  if (prior) assert.equal(actual, prior.sha256, `Changed during audit: ${path}`);
  bindings.set(path, { path, sha256: actual, bytes: bytes.length });
  return bytes;
}
const json = path => JSON.parse(bind(path));
const bindAll = list => list.forEach(b => bind(b.path, b.sha256));
function bindImages(dir) {
  for (const name of fs.readdirSync(root + dir).filter(n => n.endsWith('.png'))) bind(dir + name);
}
function pending(record) {
  assert.equal(record.productionApproved, false);
  assert.equal(record.userReview, 'pending');
  assert.equal(record.artReview, 'pending');
}

const runtime = json(base + 'bell-slot-v5-runtime-02/verification.json');
assert.equal(runtime.status, 'PASS');
assert.equal(runtime.checks.length, 7);
assert.ok(runtime.checks.every(c => c.status === 'PASS'));
assert.equal(runtime.samples.length, 499);
assert.deepEqual(runtime.browserErrors, []);
assert.equal(runtime.launchInfo.profileRemoved, true);
assert.ok(runtime.launchInfo.args.includes('--headless=new'));
assert.equal(runtime.checks[0].initial.heldExposureConfigured, true);
assert.equal(runtime.firstTimePlayers, 0);
pending(runtime);
bindAll(runtime.sources);
bindAll(runtime.sourceBindings);
bindImages(base + 'bell-slot-v5-runtime-02/');
const runtimeExecution = json(base + 'bell-slot-v5-runtime-02.execution.json');
assert.equal(runtimeExecution.exitCode, 0);
for (const name of ['bell-slot-v5-runtime-02.stdout.txt', 'bell-slot-v5-runtime-02.stderr.txt']) bind(base + name);

const geometry = json(base + 'bell-slot-v5-geometry.json');
assert.equal(geometry.status, 'SCOPED_GEOMETRY_PASS_CANDIDATE_ONLY');
bind(base + 'bell-slot-v5.json', geometry.planSha256);
bindAll(geometry.sourceBindings);
pending(geometry);
const exposure = json(base + 'bell-held-exposure-01/01-run.json');
assert.equal(exposure.exitCode, 0);
assert.equal(exposure.allSourcesUnchangedAfterRun, true);
for (const [path, hash] of Object.entries(exposure.hashes)) bind(path, hash);
assert.match(bind(base + 'bell-held-exposure-01/01.stdout.txt').toString(), /^(?:#|ℹ) pass 14\r?$/m);
assert.equal(bind(base + 'bell-held-exposure-01/01.stderr.txt').length, 0);

const supportManifest = json(base + 'bell-support-v5-manifest.json');
assert.equal(supportManifest.allUnchanged, true);
for (const b of supportManifest.sourceChecks) bind(b.path, b.expected);
bindAll(supportManifest.files);
const support = json(base + 'bell-support-v5-final-verification.json');
const earlierSupportResult = json(base + 'bell-support-v5-final-result.json');
const withoutSupportMetadata = ({ recordedAt, proposalSha256, ...rest }) => rest;
assert.deepEqual(withoutSupportMetadata(earlierSupportResult), withoutSupportMetadata(support));
assert.equal(support.passed, 13);
assert.equal(support.failed, 0);
assert.equal(support.checks.length, 13);
assert.ok(support.checks.every(c => c.pass === true));
bindAll(support.bindings);
bind(base + 'bell-support-v5-proposal.json', support.proposalSha256);
bind(base + 'bell-support-v5-audit.mjs', support.auditSha256);
assert.equal(support.npc.correction.redRetracted, true);
assert.equal(support.npc.correction.geometryChanged, false);
bind(support.npc.correction.supersededFile);
assert.equal(support.narrativeRed.notResolved, true);
assert.equal(Number(bind(base + 'bell-support-v5-final-exit.txt').toString().trim()), 0);

const gripManifest = json(base + 'bell-grip-contact-v5-run-01.manifest.json');
assert.equal(gripManifest.exitCode, 0);
assert.equal(gripManifest.sourceUnchanged, true);
bind(base + 'bell-grip-contact-v5-audit.mjs', gripManifest.scriptSha256);
bind(base + 'bell-grip-contact-v5-run-01.source.mjs', gripManifest.scriptSha256);
bind(base + 'bell-grip-contact-v5-run-01.stdout.json', gripManifest.stdoutSha256);
bind(base + 'bell-grip-contact-v5-run-01.stderr.txt', gripManifest.stderrSha256);
const grip = json(base + 'bell-grip-contact-v5-run-01.stdout.json');
assert.equal(grip.status, 'GREEN-finite-own-handle-containment-only');
assert.equal(grip.geometryChanged, false);
assert.equal(grip.productionApproved, false);
assert.equal(grip.intervalCellCount, 1024);
assert.equal(grip.certificate.length, 1024);
assert.equal(grip.priorUnresolvedRetained.length, 6);
bindAll(grip.bindings);
const finalGrip = json(base + 'bell-grip-contact-v5-final-manifest.json');
assert.equal(finalGrip.sourceBindingsUnchanged, true);
assert.equal(finalGrip.intervalCoverageVerified, true);
bindAll(finalGrip.files);

const character = json(base + 'bell-character-source-audit.json');
assert.equal(character.sources.length, 38);
assert.equal(character.productionApproved, false);
assert.equal(character.summary.sourceHasCalibrated3DBodyOrArmBones, false);
bindAll(character.sources);
const characterUI = json(base + 'bell-character-review-qa-01/verification.json');
assert.equal(characterUI.status, 'PASS');
assert.equal(characterUI.checks.length, 2);
assert.ok(characterUI.checks.every(c => c.pass === true));
assert.deepEqual(characterUI.diagnostics, []);
assert.equal(characterUI.launchInfo.profileRemoved, true);
assert.ok(characterUI.launchInfo.args.includes('--headless=new'));
assert.equal(characterUI.productionApproved, false);
bindAll(characterUI.sourceBindings);
bindImages(base + 'bell-character-review-qa-01/');

const old = json(base + 'goal-progress-bell-v4.json');
assert.equal(old.bindings.length, 89);
const allowedUpdates = new Set([
  'tasks/campaign-refactor/active-execution.md',
  'tasks/campaign-refactor/plan.md',
  'tasks/campaign-refactor/todo.md',
  'tasks/campaign-refactor/execution-2026-12-01.md',
  'tools/build-campaign-review.mjs',
  review + 'index.html',
]);
const intentionalUpdates = [];
let preserved = 0;
for (const b of old.bindings) {
  if (allowedUpdates.has(b.path)) {
    const current = sha(bind(b.path));
    intentionalUpdates.push({ path: b.path, then: b.sha256, current, changed: current !== b.sha256 });
  } else {
    bind(b.path, b.sha256);
    preserved++;
  }
}
assert.equal(preserved, 83);
assert.equal(intentionalUpdates.length, 6);
const retainedReturn = json(base + 'bell-v4-return-contact-run-02.json');
assert.equal(retainedReturn.checks.filter(c => c.pass).length, 9);
assert.equal(retainedReturn.checks.length, 10);
assert.equal(Number(bind(base + 'bell-v4-return-contact-run-02.exit.txt').toString().trim()), 2);
bind('design/validation/ink-maps-2026-11-20/revisions-2026-12-01/01-blood-night-v20.png',
  '66b2a5e9b34683e8eacdfe299bc4bc7991d43cd13dbe8abf68e31a3973acf696');

for (const name of [
  'bell-slot-v5.md', 'build-bell-slot-v5.mjs', 'bell-slot-v5-build-01.execution.json',
  'bell-slot-v5-page-build-02.execution.json', 'bell-slot-v5-runtime-01/verification.json',
  'bell-held-exposure-independent.md', 'bell-held-exposure-review.md',
  'bell-character-source-audit.md', 'bell-grip-contact-v5-review.md',
  'bell-v5-closeout-independent.md', 'verify-bell-v5-final.mjs', 'run-bell-v5-final-checks.mjs',
]) bind(base + name);
bind('tools/build-bell-character-review.mjs');
bind(review + 'bell-character-support-review.html');
bind(review + 'bell-character-support-review.json');
const index = bind(review + 'index.html').toString();
assert.ok(index.includes('href="bell-slot-v5-study.html"'));
assert.ok(index.includes('href="bell-character-support-review.html"'));

function git(args) {
  const p = spawnSync('git', args, { cwd: root, encoding: 'utf8', timeout: 45000 });
  assert.equal(p.status, 0, p.stderr || p.error?.message);
  return { args, stdout: p.stdout, stderr: p.stderr, exitCode: p.status };
}
const branch = git(['branch', '--show-current']), head = git(['rev-parse', 'HEAD']);
const remote = git(['ls-remote', 'origin', 'refs/heads/codex/story-campaign']);
assert.equal(branch.stdout.trim(), 'codex/story-campaign');
assert.equal(head.stdout.trim(), '9ca4c6b0b4f50280a38ac74ad594a5cfe0ea7adb');
assert.equal(remote.stdout.split(/\s+/)[0], head.stdout.trim());
const report = {
  kind: 'v5-binding-and-preservation-audit-not-another-gameplay-run',
  status: 'PASS', at: new Date().toISOString(), bindings: [...bindings.values()],
  preservation: { previousBindings: 89, preserved, intentionalUpdates },
  evidence: {
    slotRuntimeChecks: 7, slotRuntimeSamples: 499, browserDiagnostics: 0, profileRemoved: true,
    heldExposureUnit: 14, sourceAuditBindings: 38, gripContinuousCells: 1024,
    oldOwnHandleGroupsBoundedlyResolved: 6, supportScopedChecks: 13, characterReviewUI: 2,
    supportCurrentReference: 'bell-support-v5-final-verification.json',
    supportHistoricalResultProposal: earlierSupportResult.proposalSha256,
    supportCurrentProposal: support.proposalSha256,
    supportInitialHullClaimRetractedAndPreserved: true,
    retainedOldReturn: { passed: 9, failed: 1, exitCode: 2 },
  },
  git: { branch, head, remote, status: git(['status', '--short', '--branch']) },
  goal: {
    classification: 'progress', complete: false, firstIncomplete: 'M01', M01throughM04Accepted: false,
    userReview: 'pending', artReview: 'pending', actualFirstPlayers: 0, requiredFirstPlayers: 5, fullScope: 'A-G',
  },
  limitations: [
    'Candidate slot interaction and bounded geometry only; no unified skeleton, full gait, direct lap release or complete chapter.',
    'The frozen dual24 grip certificate is not transferable to another rig. Foot support bounds are not full leg/body clearance.',
    'Deterministic animation remains valid; a true dynamics simulation is not an added production requirement.',
    'v20 remains an art candidate; geometry remains bound to v14. M01-M04 and human/first-player gates remain unaccepted.',
    'No Computer Use, desktop, existing browser, commit or push. Earlier results and failures are preserved.',
  ],
};
const dest = root + base + 'goal-progress-bell-v5.json';
fs.writeFileSync(dest, JSON.stringify(report, null, 2) + '\n', { flag: 'wx' });
console.log(JSON.stringify({ status: 'PASS', bindings: bindings.size, preserved, intentionalUpdates: intentionalUpdates.length, complete: false, dest }));
