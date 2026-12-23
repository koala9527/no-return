import { readFile, writeFile, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const out = dirname(fileURLToPath(import.meta.url)), root = resolve(out, '../../../..');
const hash = b => createHash('sha256').update(b).digest('hex');
const read = p => readFile(resolve(root, p));
const json = async p => JSON.parse(await read(p));
const prefix = 'tasks/campaign-refactor/evidence/2026-11-29/';
const report = await json(prefix + 'interior-study-runtime-02/verification.json');
assert.equal(report.status, 'PASS'); assert.equal(report.checks.length, 13);
assert.equal(report.launchInfo.profileRemoved, true); assert.deepEqual(report.browserErrors, []);
for (const source of [...report.sources, ...report.sourceBindings]) assert.equal(hash(await read(source.path)), source.sha256, source.path);
const unit = await json(prefix + 'interior-study-unit/green-01.execution.json');
assert.equal(unit.exitCode, 0); assert.equal(unit.priorLogsUnchanged, true);
assert.match((await read(prefix + 'interior-study-unit/green-01.stdout.txt')).toString(), /# tests 36\r?\n# suites 0\r?\n# pass 36\r?\n# fail 0/);
for (const source of unit.sourceAfter) assert.equal(hash(await read(source.path)), source.sha256, source.path);
for (const source of unit.priorLogs) assert.equal(hash(await read(prefix + 'interior-study-unit/' + source.path)), source.sha256, source.path);
const proposal = await json(prefix + 'interior-structure-proposal.json');
assert.equal(proposal.productionApproved, false); assert.equal(proposal.userReview, 'pending'); assert.equal(proposal.artReview, 'pending');
const index = (await read('tasks/campaign-refactor/review-2026-11-28/index.html')).toString();
assert.ok(index.includes('href="interior-study.html"'));
await stat(resolve(root, prefix, 'interior-structure-independent.md'));
const bindings = [];
for (const path of [prefix + 'interior-structure-proposal.json', prefix + 'interior-structure-proposal.md', prefix + 'interior-structure-independent.md',
  prefix + 'interior-study-unit/green-01.execution.json', prefix + 'interior-study-unit/run-02.execution.json',
  prefix + 'interior-study-runtime-01/verification.json', prefix + 'interior-study-runtime-02/verification.json',
  'tasks/campaign-refactor/active-execution.md', 'tasks/campaign-refactor/todo.md', 'tasks/campaign-refactor/plan.md',
  'tasks/campaign-refactor/execution-2026-11-29.md', 'tools/build-campaign-review.mjs',
  'tasks/campaign-refactor/review-2026-11-28/index.html', 'tests/tools/interior-study.test.mjs']) {
  bindings.push({ path, sha256: hash(await read(path)) });
}
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
const result = { createdAt: new Date().toISOString(), classification: 'progress', goalStatusObserved: 'active',
  consecutiveBlockedTurns: 0, scope: 'Full A-G retained; M01 local structural study only',
  branch: git('branch', '--show-current'), head: git('rev-parse', 'HEAD'), remoteObserved: git('ls-remote', 'origin', 'refs/heads/codex/story-campaign'),
  workingTreeStatus: git('status', '--short', '--branch'), changesCommittedOrPushed: false,
  finalUnitTests: { passed: 36, failed: 0, redEvidencePreserved: true },
  finalHeadless: { passed: 13, failed: 0, errors: [], profileRemoved: true, humanPlayer: false },
  finalBindingsMatch: true, sourceBindings: [...report.sources, ...report.sourceBindings], bindings,
  approvals: { userReview: 'pending', artReview: 'pending', productionApproved: false, firstTimePlayers: 0, requiredFirstTimePlayers: 5 },
  incomplete: ['M01-M04', 'approved genuine HD master', 'production 16 color +16 pixel binary masks',
    'independent production collision/spawns/occlusion', 'whole-chapter routes', 'B-G'],
  next: ['Door swing/two-person entry and stair retreat envelopes', 'Archive braziers/ash-free retreat and herb-garden adjacency',
    'Continuous bell stair, waiting position and sweep envelopes', 'Temple lamp and two-attack movement space',
    'External routes, side-key door, world/camera review with actual human/art review'],
  desktopOrExistingBrowserUsed: false };
await writeFile(resolve(out, 'goal-progress-interior-structure.json'), JSON.stringify(result, null, 2) + '\n', { flag: 'wx' });
console.log(JSON.stringify({ status: 'PASS', unitTests: 36, headlessChecks: 13, bindings: bindings.length,
  branch: result.branch, head: result.head, remote: result.remoteObserved, classification: result.classification }));
