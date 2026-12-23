// Tool-only verification. Never starts Chrome/Edge or connects to the game.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const evidence = fileURLToPath(new URL('.', import.meta.url));
const root = resolve(evidence, '../../../../..');
const runRoot = mkdtempSync(join(evidence, 'verification-'));
const records = [];
const save = (name, data) => writeFileSync(join(runRoot, name), data, { flag: 'wx' });
const json = (name, value) => save(name, `${JSON.stringify(value, null, 2)}\n`);
function run(label, executable, args, extraEnv = {}, expected = 0) {
  const result = spawnSync(executable, args, { cwd: root, env: { ...process.env, ...extraEnv }, encoding: 'utf8', timeout: 30000 });
  save(`${label}.stdout.txt`, result.stdout ?? ''); save(`${label}.stderr.txt`, result.stderr ?? '');
  const record = { label, command: [executable, ...args], cwd: root, env: extraEnv, expectedExitCode: expected,
    exitCode: result.status, signal: result.signal, error: result.error?.message, browserLaunched: false };
  records.push(record); json(`${label}.command.json`, record);
  assert.equal(result.status, expected, `${label}: ${result.stderr || result.stdout}`);
  console.log(`${label}: exit ${result.status} (expected ${expected})`);
  return result;
}
const owned = ['tools/lib/headless-runtime.mjs', 'tools/lib/browser-cdp.mjs',
  'tools/verify-campaign-graybox.mjs', 'tools/verify-map-tile-lab.mjs', 'tests/tools/headless-runtime.test.mjs'];
try {
  run('helper-tests', process.execPath, ['--test', owned[4]], { HEADLESS_TEST_ROOT: join(runRoot, 'fixtures') });
  for (const [index, path] of owned.entries()) run(`syntax-${index + 1}`, process.execPath, ['--check', path]);
  const chrome = join(process.env.ProgramFiles, 'Google/Chrome/Application/chrome.exe');
  const edge = join(process.env['ProgramFiles(x86)'], 'Microsoft/Edge/Application/msedge.exe');
  for (const [browser, executable] of [['chrome', chrome], ['edge', edge]]) {
    for (const [name, script] of [['graybox', owned[2]], ['tile-lab', owned[3]]]) {
      const output = join(runRoot, `${name}-${browser}-not-created`);
      const result = run(`preflight-${name}-${browser}`, process.execPath, [script, '--preflight'], {
        CHROME_PATH: executable, ACCEPTANCE_URL: 'http://127.0.0.1:4179/', ACCEPTANCE_OUTPUT: output,
      });
      const plan = JSON.parse(result.stdout);
      assert.equal(plan.executable, executable); assert.equal(existsSync(output), false);
      assert.match(plan.classification, /no browser or game checks/);
    }
  }
  for (const [name, script] of [['graybox', owned[2]], ['tile-lab', owned[3]]]) {
    const output = join(runRoot, `${name}-invalid-path`);
    const env = { CHROME_PATH: join(runRoot, 'absent-browser.exe'), ACCEPTANCE_URL: 'http://127.0.0.1:4179/', ACCEPTANCE_OUTPUT: output };
    run(`rejected-${name}`, process.execPath, [script], env, 1);
    const bytes = readFileSync(join(output, 'browser-verification.json'));
    const report = JSON.parse(bytes);
    assert.equal(report.status, 'FAIL'); assert.equal(report.checks.length, 0); assert.equal(report.launches.length, 0);
    assert.match(report.error, /CHROME_PATH/);
    run(`no-overwrite-${name}`, process.execPath, [script], env, 1);
    assert.deepEqual(readFileSync(join(output, 'browser-verification.json')), bytes);
  }
  const normalize = text => text.replace(/\s+/g, ' ').trim();
  const ast = (path, text) => ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
  function calls(tree, prefix) {
    const result = [];
    const visit = node => {
      if (ts.isCallExpression(node) && (node.expression.getText(tree) === prefix || node.expression.getText(tree).startsWith(`${prefix}.`))) {
        const text = normalize(node.getText(tree));
        if (!text.includes('Only --preflight is supported')) result.push(text);
      }
      ts.forEachChild(node, visit);
    };
    visit(tree); return result;
  }
  function inputFunctions(tree) {
    const names = new Set(['walkTo', 'reset', 'routePath', 'goToLocation', 'labReady', 'waitForLab', 'tapAndRead', 'key', 'tap', 'click']);
    const result = {};
    const visit = node => {
      if ((ts.isVariableDeclaration(node) || ts.isFunctionDeclaration(node)) && names.has(node.name?.getText(tree))) result[node.name.getText(tree)] = normalize(node.getText(tree));
      ts.forEachChild(node, visit);
    };
    visit(tree); return result;
  }
  const unchanged = [];
  for (const path of [owned[1], owned[2], owned[3]]) {
    const baseline = run(`baseline-${path.split('/').at(-1)}`, 'git', ['show', `HEAD:${path}`]).stdout;
    const before = ast(path, baseline), after = ast(path, readFileSync(join(root, path), 'utf8'));
    assert.deepEqual(calls(after, 'assert'), calls(before, 'assert'), `${path}: original assertions changed`);
    assert.deepEqual(calls(after, 'check'), calls(before, 'check'), `${path}: check coverage changed`);
    assert.deepEqual(inputFunctions(after), inputFunctions(before), `${path}: input/settled functions changed`);
    unchanged.push({ path, originalAssertions: calls(before, 'assert').length, originalCheckCalls: calls(before, 'check').length,
      inputFunctions: Object.keys(inputFunctions(before)), unchanged: true });
  }
  json('unchanged-assertions-and-input.json', unchanged);
  const baselineHashes = JSON.parse(readFileSync(join(evidence, 'baseline-hashes.json'), 'utf8').replace(/^\uFEFF/, ''));
  const hash = path => createHash('sha256').update(readFileSync(join(root, path))).digest('hex');
  const historical = baselineHashes.filter(item => item.path.includes('/evidence/')).map(item => {
    assert.equal(hash(item.path), item.sha256);
    const report = JSON.parse(readFileSync(join(root, item.path), 'utf8'));
    return { ...item, status: report.status, checks: report.checks.length, diagnostics: report.diagnostics.length, unchanged: true };
  });
  json('preserved-historical-evidence.json', historical);
  const parentLogs = ['tasks/campaign-refactor/evidence/2026-11-28/headless-review-tests.log',
    'tasks/campaign-refactor/evidence/2026-11-28/headless-review-tests.exit.txt'];
  json('parent-failure-references.json', parentLogs.map(path => ({ path, sha256: hash(path) })));
  run('diff-check', 'git', ['diff', '--check', '--', ...owned]);
  for (const path of owned) assert(!/GameProject|C:\\\\Users\\\\lv/.test(readFileSync(join(root, path), 'utf8')), `${path}: old PC path`);
  json('final-tool-hashes.json', owned.map(path => ({ path, sha256: hash(path) })));
  json('summary.json', { status: 'PASS', scope: 'helper and CLI startup only', browserRuns: 0, checks: records,
    history: historical, assertionsAndInput: unchanged, node: process.version });
  console.log(`TOOLING READY: ${runRoot}`);
} catch (error) {
  json('summary.json', { status: 'FAIL', scope: 'helper and CLI startup only', browserRuns: 0, checks: records, error: error.stack });
  console.error(error); process.exitCode = 1;
}
