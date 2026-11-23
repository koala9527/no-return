import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const evidence = dirname(fileURLToPath(import.meta.url));
const workspace = realpathSync(resolve(evidence, '../../../../../..'));
const copy = join(evidence, 'rollback-copy');
assert.equal(readFileSync(join(copy, '.campaign-graybox-rollback-copy'), 'utf8'), workspace);
const files = [
  'src/main.ts', 'src/scenes/battle-scene.ts', 'src/scenes/campaign-map-lab-scene.ts',
  'src/gameplay/level/campaign-graybox.ts', 'src/config/chapter-one-graybox.ts',
  'tests/unit/level/campaign_graybox_test.ts', 'src/gameplay/input/keyboard-event-gate.ts',
  'tests/unit/input/keyboard_event_gate_test.ts', 'tools/verify-campaign-graybox.mjs',
  'tools/verify-menu-input.mjs', 'docs/architecture/adr-012-campaign-spatial-graybox.md',
  'docs/architecture/adr-013-native-keyboard-event-idempotency.md',
  'tasks/campaign-refactor/plan.md', 'tasks/campaign-refactor/todo.md',
  'tasks/campaign-refactor/execution-2026-11-20.md', 'tasks/campaign-refactor/active-execution.md',
  'tasks/campaign-refactor/map-production-budget.md', 'design/validation/ink-maps-2026-11-20/README.md',
  'tasks/campaign-refactor/evidence/2026-11-20/restart/integration/verify-entry.mjs',
];
const preserved = [
  'src/gameplay/level/campaign-contract.ts', 'src/config/chapter-one-campaign.ts',
  'tests/unit/level/campaign_contract_test.ts', 'tests/unit/level/campaign_v1_fixtures_test.ts',
  'tests/fixtures/campaign-v1-progress.json', 'src/gameplay/level/level-progress.ts',
  'src/config/level-config.ts', 'src/scenes/components/chapter-menus.ts',
  'tools/lib/browser-cdp.mjs', 'package.json',
];
const hash = file => createHash('sha256').update(readFileSync(file)).digest('hex');
const empty = join(evidence, 'baseline-empty.txt');
writeFileSync(empty, '');
const entries = [];
let patch = '';
for (const file of files) {
  const current = join(workspace, file), baseline = join(evidence, 'baseline', file);
  const hasBaseline = existsSync(baseline);
  const result = spawnSync('git', ['diff', '--no-index', '--no-ext-diff', '--no-color', '--text', '--', hasBaseline ? baseline : empty, current], { encoding: 'utf8', windowsHide: true });
  assert(result.status === 0 || result.status === 1, result.stderr);
  if (result.stdout) {
    const body = result.stdout.split('\n').filter(line => !line.startsWith('index ')).map(line => {
      if (line.startsWith('diff --git ')) return `diff --git a/${file} b/${file}${hasBaseline ? '' : '\nnew file mode 100644'}`;
      if (line.startsWith('--- ')) return hasBaseline ? `--- a/${file}` : '--- /dev/null';
      if (line.startsWith('+++ ')) return `+++ b/${file}`;
      return line;
    }).join('\n');
    patch += body;
  }
  entries.push({ file, baselineSha256: hasBaseline ? hash(baseline) : null, modifiedSha256: hash(current) });
  const target = join(copy, file);
  mkdirSync(dirname(target), { recursive: true }); copyFileSync(current, target);
}
const preservedFiles = preserved.map(file => {
  const sha256 = hash(join(workspace, file));
  if (!existsSync(join(copy, file))) {
    mkdirSync(dirname(join(copy, file)), { recursive: true });
    copyFileSync(join(workspace, file), join(copy, file));
  }
  assert.equal(hash(join(copy, file)), sha256, `Preserved copy mismatch: ${file}`);
  return { file, sha256 };
});
const manifest = {
  workspace, copy, branch: 'codex/story-campaign', createdAt: new Date().toISOString(),
  changedBranch: 'DEV && URLSearchParams.get("campaignLab") === "1"; boundary-clipped movement; native keyboard event identity gate',
  files: entries, preservedFiles,
  artifacts: {
    MODIFIED_FILE: join(workspace, 'src/main.ts'), DIFF_FILE: join(evidence, 'changes.patch'),
    VERIFICATION: join(evidence, 'VERIFICATION.txt'), ROLLBACK: join(evidence, 'ROLLBACK.sh'),
  },
};
writeFileSync(join(evidence, 'changes.patch'), patch);
writeFileSync(join(evidence, 'rollback-manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
copyFileSync(join(workspace, 'src/main.ts'), join(evidence, 'MODIFIED_FILE.ts'));
console.log(`EVIDENCE PREPARED: ${files.length} changed files, ${preservedFiles.length} preserved hashes, byte-exact modified copy`);
