import fs from 'node:fs';
import { resolve, dirname, relative, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../../..');
const evidence = 'tasks/campaign-refactor/evidence/2026-12-01/';
const output = process.argv[2];
if (!output) throw Error('Supply a fresh evidence JSON filename');
const out = resolve(root, evidence, output), rel = relative(resolve(root, evidence), out);
assert.ok(rel && !rel.startsWith('..') && !isAbsolute(rel));
assert.equal(fs.existsSync(out), false, 'Never overwrite a prior audit');
const hash = b => createHash('sha256').update(b).digest('hex'), bindings = new Map();
const bind = (path, expected) => {
  const b = fs.readFileSync(resolve(root, path)), sha256 = hash(b);
  if (expected) assert.equal(sha256, expected, path);
  if (bindings.has(path)) assert.equal(bindings.get(path).sha256, sha256);
  bindings.set(path, { path, sha256, bytes: b.length }); return b;
};
const json = path => JSON.parse(bind(path));
const runtime = json(evidence + 'bell-motion-runtime-03/verification.json');
assert.equal(runtime.status, 'PASS'); assert.equal(runtime.checks.length, 9); assert.equal(runtime.samples.length, 224);
assert.deepEqual(runtime.browserErrors, []); assert.equal(runtime.launchInfo.profileRemoved, true);
assert.equal(runtime.productionApproved, false); assert.equal(runtime.userReview, 'pending'); assert.equal(runtime.firstTimePlayers, 0);
for (const b of [...runtime.sourceBindings, ...runtime.sources]) bind(b.path, b.sha256);
const packet = json('tasks/campaign-refactor/review-2026-11-28/bell-motion-study.json');
assert.equal(packet.artReview, 'pending'); assert.equal(packet.productionApproved, false);
assert.equal(packet.motion.floor.rampTopY, 608);
assert.deepEqual(packet.motion.floor.supportPatches, [{ layerId: 'half', bounds: [966, 583, 14, 10], topHeightWorld: 244 }]);
const base = json('tasks/campaign-refactor/evidence/2026-11-29/interior-structure-proposal.json');
const stairs = json('tasks/campaign-refactor/evidence/2026-11-29/bell-stair-space-v1.json');
assert.deepEqual(packet.plan.baseline.unit, base.units.find(u => u.id === 'bell'));
assert.deepEqual(packet.plan.baseline.stair, stairs.newLayer);
const bell = packet.proposal.units.find(u => u.id === 'bell');
assert.deepEqual(bell.walkConnections, stairs.walkConnections);
for (const layer of ['ground', 'half']) for (const key of ['floors', 'obstacles']) assert.deepEqual(bell.layers.find(l => l.id === layer)[key],
  base.units.find(u => u.id === 'bell').layers.find(l => l.id === layer)[key]);

const units = json(evidence + 'bell-motion-unit/run-002.execution.json');
assert.equal(units.status, 'GREEN'); assert.equal(units.exitCode, 0); assert.equal(units.sourcesUnchanged, true);
for (const b of units.sourceHashesAfter) bind(b.path, b.sha256);
const tap = bind(evidence + 'bell-motion-unit/run-002.stdout.txt').toString();
assert.match(tap, /# tests 67\b/); assert.match(tap, /# pass 67\b/); assert.match(tap, /# fail 0\b/);
bind(evidence + 'bell-motion-unit/run-002.stderr.txt'); bind(evidence + 'bell-motion-unit/brief-002.md');
for (const b of units.oldRedHashesAfter) bind(b.path, b.sha256);

const assembly = json(evidence + 'bell-assembly-study-01/manifest.json');
for (const b of assembly.sources) bind(b.path, b.sha256);
assert.deepEqual(assembly.runs.map(r => [r.passed, r.failed]), [[12, 1], [13, 0]]);
assert.equal(assembly.storyAndContactIssuesClosed, false);
const plan = json(evidence + 'bell-mechanism-v2.json'), contact = json(evidence + 'bell-contact-v2.json');
assert.equal(plan.productionApproved, false); assert.equal(plan.M01Approved, false); assert.equal(plan.BGatePassed, false);
assert.equal(contact.productionApproved, false); assert.equal(contact.hammerSafetyVerified, false); assert.equal(contact.bellContactVerified, false);
for (const b of plan.sourceBindings) bind(b.path, b.sha256);
bind('design/validation/ink-maps-2026-11-20/revisions-2026-12-01/01-blood-night-v20.png', '66b2a5e9b34683e8eacdfe299bc4bc7991d43cd13dbe8abf68e31a3973acf696');
for (const path of ['bell-motion-runtime-01/verification.json', 'bell-motion-runtime-02/verification.json',
  'bell-motion-unit/run-001.execution.json', 'bell-motion-unit/brief-001.md', 'bell-contact-v2.md', 'bell-motion-design-review.md']) bind(evidence + path);
for (const file of fs.readdirSync(resolve(root, evidence + 'bell-motion-runtime-03')).filter(f => f.endsWith('.png'))) bind(evidence + 'bell-motion-runtime-03/' + file);
for (const path of ['tools/build-bell-motion-study.mjs', 'tools/build-campaign-review.mjs',
  'tasks/campaign-refactor/active-execution.md', 'tasks/campaign-refactor/plan.md', 'tasks/campaign-refactor/todo.md',
  'tasks/campaign-refactor/execution-2026-12-01.md', 'tasks/campaign-refactor/review-2026-11-28/index.html']) bind(path);
assert.match(bind('tasks/campaign-refactor/review-2026-11-28/index.html').toString(), /href="bell-motion-study.html"/);
const git = args => {
  const r = spawnSync('git', args, { cwd: root, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr); return { args, exitCode: r.status, stdout: r.stdout, stderr: r.stderr };
};
const branch = git(['branch', '--show-current']), head = git(['rev-parse', 'HEAD']), remote = git(['ls-remote', 'origin', 'refs/heads/codex/story-campaign']);
assert.equal(branch.stdout.trim(), 'codex/story-campaign'); assert.equal(head.stdout.trim(), '9ca4c6b0b4f50280a38ac74ad594a5cfe0ea7adb');
assert.equal(remote.stdout.split(/\s+/)[0], head.stdout.trim());
bind(relative(root, fileURLToPath(import.meta.url)).replaceAll('\\', '/'));
const result = { status: 'PASS', recordedAt: new Date().toISOString(), kind: 'bell-motion-final-binding-audit-not-rerun',
  units: { passed: 67, failed: 0, exitCode: 0 }, assemblyChecks: { passed: 13, failed: 0, firstRedPreserved: true },
  runtime: { passed: 9, observations: 224, browserDiagnostics: 0, profileRemoved: true },
  bindings: [...bindings.values()], git: { branch, head, remote, status: git(['status', '--short', '--branch']) },
  goal: { classification: 'progress', complete: false, firstIncomplete: 'M01', userReview: 'pending', artReview: 'pending', firstTimePlayers: 0, requiredFirstTimePlayers: 5 },
  productionApproved: false, limitations: ['Candidate actor-to-modeled-components diagnostic only; supports/self-collision/dynamics are separate.',
    'Contact layouts remain incompatible; held release, pillar hand path, sheath latch, bell strike and subsequent key return remain open.',
    'No M01-M04 or B-G acceptance, HD production master or formal16+16 delivered in this increment.',
    'All edits remain local and uncommitted; no desktop, Computer Use or existing browser control.'] };
fs.writeFileSync(out, JSON.stringify(result, null, 2) + '\n', { flag: 'wx' });
console.log(JSON.stringify({ status: result.status, bindings: bindings.size, output: relative(root, out), complete: false }));
