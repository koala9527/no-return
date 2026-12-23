import fs from 'node:fs';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
const root = fileURLToPath(new URL('../../../../', import.meta.url));
const base = 'tasks/campaign-refactor/evidence/2026-12-01/';
const review = 'tasks/campaign-refactor/review-2026-11-28/';
const bindings = new Map(), sha = b => createHash('sha256').update(b).digest('hex');
function bind(path, expected) {
  const bytes = fs.readFileSync(root + path), hash = sha(bytes);
  if (expected) assert.equal(hash, expected, path);
  if (bindings.has(path)) assert.equal(hash, bindings.get(path).sha256, 'Changed during audit: ' + path);
  bindings.set(path, { path, sha256: hash, bytes: bytes.length }); return bytes;
}
const json = path => JSON.parse(bind(path));
const bindAll = list => list.forEach(b => bind(b.path, b.sha256));
const directory = path => { for (const entry of fs.readdirSync(root + path, { withFileTypes: true })) {
  if (entry.isDirectory()) directory(path + entry.name + '/'); else bind(path + entry.name);
} };
function runtime(name, count) {
  const r = json(base + name + '/verification.json');
  assert.equal(r.status, 'PASS'); assert.equal(r.checks.length, count); assert.ok(r.checks.every(c => c.pass === true));
  assert.equal(r.productionApproved, false); assert.equal(r.firstTimePlayers, 0);
  assert.equal(r.userReview, 'pending'); assert.equal(r.artReview, 'pending');
  assert.deepEqual(r.browserDiagnostics, []); assert.equal(r.launchInfo.profileRemoved, true);
  assert.equal(r.launchInfo.exitCode, 0); assert.ok(r.launchInfo.args.includes('--headless=new'));
  bindAll(r.sources); bindAll(r.sourceBindings); directory(base + name + '/');
  const execution = json(base + name + '.execution.json');
  assert.equal(execution.exitCode, 0); assert.equal(execution.sourceUnchanged, true);
  bind(execution.argv[0], execution.scriptSha256After);
  bind(base + name + '.stdout.txt', execution.stdoutSha256);
  bind(base + name + '.stderr.txt', execution.stderrSha256);
  return r;
}
const route = runtime('chapter-route-runtime-02', 25);
assert.equal(route.observations.length, 1235);
const final = route.checks.find(c => c.final).final;
assert.equal(final.visits.length, 11); assert.equal(final.bodyHalfWorld, 22); assert.equal(final.campaignFactsWritten, false);
assert.deepEqual(final.transitionsTaken, ['ground-enter-stair', 'stair-enter-half', 'half-return-stair', 'stair-return-ground']);
assert.ok(final.surfaceWalk.totalDistanceWorld > 33000);
const firstRoute = json(base + 'chapter-route-runtime-01/verification.json');
assert.equal(firstRoute.status, 'FAIL'); assert.match(firstRoute.error, /Route timeout y:786/);
directory(base + 'chapter-route-runtime-01/');
const releaseUI = runtime('direct-release-review-runtime-01', 4);
const releaseEnd = releaseUI.checks.find(c => c.ended).ended;
assert.equal(releaseEnd.events.length, 1); assert.equal(releaseEnd.movingIds.length, 110);
assert.equal(releaseEnd.staticIds.length, 150); assert.equal(releaseEnd.supportIds.length, 73);
assert.equal(releaseEnd.timeMs, 2600);

const exterior = json(base + 'exterior-route-v1-final-verification.json');
assert.equal(exterior.exitCode, 0); assert.deepEqual([exterior.testResult.pass, exterior.testResult.fail], [25, 0]);
bind(exterior.frozenPlan.path, exterior.frozenPlan.sha256);
bind(exterior.finalReport.path, exterior.finalReport.sha256);
bindAll(exterior.sourceBindingsRechecked); bindAll(exterior.ownArtifacts);
assert.equal(exterior.priorRuns[0].exitCode, 1);
const firstExterior = json(base + 'exterior-route-v1-run-001.json');
assert.deepEqual([firstExterior.summary.pass, firstExterior.summary.fail], [17, 5]);
const plan = json(base + 'exterior-route-v1.json');
assert.equal(plan.proposal.units.length, 1); assert.equal(plan.proposal.units[0].id, 'chapter');
assert.equal(plan.runtimeItinerary.length, 20);
assert.equal(plan.productionApproved, false);
const adjacency = json(base + 'exterior-route-v2-final-verification.json');
assert.equal(adjacency.exitCode, 0);
assert.deepEqual([adjacency.summary.pass, adjacency.summary.fail, adjacency.summary.retainedDesignRed], [8, 0, 1]);
assert.equal(adjacency.summary.fullRescueRouteApproved, false);
bind(adjacency.proposal.path, adjacency.proposal.sha256);
bind(adjacency.frozenV1.path, adjacency.frozenV1.sha256);
bindAll(adjacency.files);
const adjacencyPlan = json(base + 'exterior-route-v2-proposal.json');
bindAll(adjacencyPlan.sourceBindings);

const author = json(base + 'bell-direct-release-v6-01/manifest.json');
for (const key of ['authorFiles', 'documentation', 'authorEvidence', 'readonlyDependencies']) bindAll(author[key]);
const unit = json(base + 'bell-direct-release-independent-run-04/execution.json');
assert.equal(unit.exitCode, 0); assert.deepEqual(unit.changedDuringRun, []);
for (const s of unit.sources) { bind(s.path, s.sha256); bind(base + 'bell-direct-release-independent-run-04/' + s.snapshot, s.sha256); }
bindAll(unit.sourceBindings);
bind(base + 'bell-direct-release-independent-run-04/stdout.txt', unit.stdoutSha256);
bind(base + 'bell-direct-release-independent-run-04/stderr.txt', unit.stderrSha256);
assert.match(bind(base + 'bell-direct-release-independent-run-04/stdout.txt').toString(), /^(?:#|ℹ) pass 15\r?$/m);
for (const n of ['01', '02', '03', '04']) {
  const dir = base + 'bell-direct-release-independent-run-' + n + '/';
  const run = json(dir + 'execution.json');
  assert.equal(run.exitCode, ['02', '03'].includes(n) ? 1 : 0);
  for (const s of run.sources) bind(dir + s.snapshot, s.sha256);
  bind(dir + 'stdout.txt', run.stdoutSha256); bind(dir + 'stderr.txt', run.stderrSha256);
  directory(dir);
}

const old = json(base + 'goal-progress-bell-v5.json');
assert.equal(old.bindings.length, 180);
const allowed = new Set(['active-execution.md', 'plan.md', 'todo.md', 'execution-2026-12-01.md'].map(n => 'tasks/campaign-refactor/' + n));
allowed.add('tools/build-campaign-review.mjs'); allowed.add(review + 'index.html');
const changes = []; let preserved = 0;
for (const b of old.bindings) {
  if (allowed.has(b.path)) changes.push({ path: b.path, then: b.sha256, current: sha(bind(b.path)) });
  else { bind(b.path, b.sha256); preserved++; }
}
assert.equal(preserved, 174); assert.equal(changes.length, 6);
for (const n of ['spatial-v6-progress.md', 'exterior-route-v1.md', 'direct-release-v6.md', 'bell-character-profile-v6.md',
  'bell-direct-release-independent-review.md', 'bell-direct-release-independent-brief-01.md', 'bell-direct-release-independent-brief-02.md',
  'chapter-route-v1-independent-review.md', 'exterior-route-v2-proposal.md', 'verify-spatial-v6-final.mjs', 'run-spatial-v6-command.mjs']) bind(base + n);
for (const n of ['chapter-route-build-01', 'chapter-route-build-02', 'direct-release-review-build-01', 'campaign-review-v6-build-01', 'chapter-route-runtime-01']) {
  const e = json(base + n + '.execution.json');
  assert.equal(e.exitCode, n === 'chapter-route-runtime-01' ? 1 : 0);
  bind(base + n + '.stdout.txt', e.stdoutSha256); bind(base + n + '.stderr.txt', e.stderrSha256);
}
const index = bind(review + 'index.html').toString();
assert.ok(index.includes('href="chapter-route-study.html"'));
assert.ok(index.includes('href="bell-direct-release-review.html"'));
function git(args) {
  const r = spawnSync('git', args, { cwd: root, encoding: 'utf8', timeout: 45000 });
  assert.equal(r.status, 0, r.stderr || r.error?.message);
  return { args, stdout: r.stdout, stderr: r.stderr, exitCode: r.status };
}
const branch = git(['branch', '--show-current']), head = git(['rev-parse', 'HEAD']);
const remote = git(['ls-remote', 'origin', 'refs/heads/codex/story-campaign']);
assert.equal(branch.stdout.trim(), 'codex/story-campaign');
assert.equal(head.stdout.trim(), '9ca4c6b0b4f50280a38ac74ad594a5cfe0ea7adb');
assert.equal(remote.stdout.split(/\s+/)[0], head.stdout.trim());
const result = { kind: 'spatial-v6-binding-preservation-audit-not-new-gameplay', status: 'PASS', at: new Date().toISOString(),
  bindings: [...bindings.values()], preservedPreviousBindings: preserved, intentionalUpdates: changes,
  evidence: { wholeChapterRuntime: { checks: 25, observations: 1235, landmarks: 11, production: false }, exteriorScopedChecks: 25,
    directReleaseIndependentChecks: 15, directReleaseUI: 4, browserDiagnostics: 0, profilesRemoved: true,
    adjacencyV2BoundedChecks: 8, adjacencyV2RetainedStretcherRed: 1,
    preservedFailures: ['exterior first run17/22', 'route first runtime waypoint oscillation', 'direct release thigh/link and seat-leg/plate'] },
  git: { branch, head, remote, status: git(['status', '--short', '--branch']) },
  goal: { classification: 'progress', complete: false, fullScope: 'A-G', firstIncomplete: 'M01', M01throughM04Accepted: false,
    userReview: 'pending', artReview: 'pending', actualFirstPlayers: 0, requiredFirstPlayers: 5 },
  limitations: ['Whole chapter candidate static topology, no boss victories, story keys, production spawn/collision/occlusion or art approval.',
    'Archive/herb adjacency, stretcher drain, story gate bypass and non-bell terrain heights remain unresolved.',
    'Unified profile first-swing slice only; new footplate is disconnected from old slot; fast return/low swing/pillar/send/return remain unstitched.',
    'Finite geometry samples do not certify continuous full-assembly clearance or loads; true dynamics is not an added mandatory gate.',
    'CLI, files, isolated headless only. No desktop/CUA/existing browser, commit or push.'] };
fs.writeFileSync(root + base + 'goal-progress-spatial-v6.json', JSON.stringify(result, null, 2) + '\n', { flag: 'wx' });
console.log(JSON.stringify({ status: 'PASS', bindings: bindings.size, preservedPreviousBindings: preserved, complete: false }));
