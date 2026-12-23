import { readFile, writeFile, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

const root = process.cwd();
const directory = 'tasks/campaign-refactor/evidence/2026-11-28';
const json = async file => JSON.parse(await readFile(resolve(root, file), 'utf8'));
const text = async file => (await readFile(resolve(root, file), 'utf8')).trim();
const git = args => {
  const result = spawnSync('git', args, { cwd: root, encoding: 'utf8', windowsHide: true });
  return { command: ['git', ...args], exitCode: result.status, stdout: result.stdout.trim(), stderr: result.stderr.trim() };
};
const tests = [];
for (const [name, count] of [['jest', 499], ['typecheck', null], ['build', null], ['map-pipeline', 27], ['native-tiles', 32], ['4k-candidate-tiles', 32]]) {
  tests.push({ name, count, exitCode: Number(await text(`${directory}/${name}.exit.txt`)), log: `${directory}/${name}.log` });
}
const runtime = [];
for (const name of ['graybox', 'tile-lab', 'legacy-regression']) {
  const file = `${directory}/${name}/browser-verification.json`, report = await json(file);
  runtime.push({ name, path: file, status: report.status, checks: report.checks.length, diagnostics: report.diagnostics,
    exitCode: Number(await text(`${directory}/${name}.exit.txt`)), productionApproval: false });
}
const review = await json(`${directory}/review-page-file/review-page-qa.json`);
const gate = await json(`${directory}/production-gate/final-report.json`);
const ownedBrowserTest = await text(`${directory}/production-gate/review-green.stdout.txt`);
const js = (await readdir(resolve(root, 'dist/assets'))).filter(n => n.endsWith('.js'));
const forbidden = ['CampaignMapLabScene', 'CampaignMapTileLabScene', 'campaignTileLab', 'campaignLab', 'blood-night-graybox-v1'];
const unexpected = [];
for (const name of js) {
  const contents = await text(`dist/assets/${name}`);
  unexpected.push(...forbidden.filter(symbol => contents.includes(symbol)).map(symbol => ({ file: name, symbol })));
}
const inputs = ['tools/campaign-production-gate.mjs', 'tests/tools/campaign-production-gate.test.mjs',
  'tools/lib/headless-runtime.mjs', 'tools/lib/browser-cdp.mjs', 'tests/tools/headless-runtime.test.mjs',
  'tools/verify-campaign-graybox.mjs', 'tools/verify-map-tile-lab.mjs', 'tools/build-campaign-review.mjs',
  'tools/serve-acceptance.mjs', 'tasks/campaign-refactor/review-2026-11-28/index.html'];
const fileHashes = await Promise.all(inputs.map(async path => ({ path, sha256: createHash('sha256').update(await readFile(resolve(root, path))).digest('hex') })));
const summary = { schemaVersion: 1, recordedAt: new Date().toISOString(), dateInAsiaShanghai: '2026-11-28',
  node: process.version, pinnedPnpm: '11.15.1', goal: 'active', git: {
    head: git(['rev-parse', 'HEAD']), divergence: git(['rev-list', '--left-right', '--count', 'HEAD...origin/codex/story-campaign']),
    retainedRuntimeAndLock: git(['diff', '--exit-code', '--', 'src', 'public', 'package.json', 'pnpm-lock.yaml']),
    whitespace: git(['diff', '--check']), workingTree: git(['status', '--short']) }, tests, runtime,
  productionJavaScript: { unexpectedDevelopmentSymbols: unexpected, passed: unexpected.length === 0, isRuntimeTest: false },
  newToolTests: { headless: { passed: 21, evidence: `${directory}/headless-portability/verification-16S4z3/summary.json` },
    productionGate: { passed: Number(/tests (\d+)/.exec(ownedBrowserTest)?.[1]), evidence: `${directory}/production-gate/review-green.execution.json` } },
  reviewPage: { status: review.status, checks: review.checks.length, evidence: `${directory}/review-page-file/review-page-qa.json`, productionApproval: false },
  productionGate: { technical: gate.technical.status, production: gate.production.status,
    milestones: Object.fromEntries(Object.entries(gate.milestones).map(([k, v]) => [k, v.status])), issues: gate.issues.length },
  firstTimePlayers: { minimum: 5, actual: 0, gate: 'C03', status: 'pending' },
  imageGeneration: { status: 'failed', httpStatus: 503, output: null, evidence: `${directory}/imagegen-blood-night-v2-attempt.json` },
  limitations: ['Human user/art approval pending', 'No approved production master or mask', 'Candidate collision/spawns not production verified',
    'M01-M04 not accepted; B-G not implemented', 'Initial Vite inherited open:true; possible automatic desktop tab, not inspected or controlled; restarted open:false',
    'All historical failures and current red checks retained', 'No commit or push in this continuation'], fileHashes };
await writeFile(resolve(root, directory, 'verification-summary.json'), JSON.stringify(summary, null, 2) + '\n');
console.log(JSON.stringify({ tests: tests.map(t => [t.name, t.exitCode]), runtime: runtime.map(t => [t.name, t.status, t.checks]),
  newToolTests: summary.newToolTests, production: summary.productionGate, developmentSymbols: unexpected, runtimeAndLockUnchanged: summary.git.retainedRuntimeAndLock.exitCode === 0 }, null, 2));
