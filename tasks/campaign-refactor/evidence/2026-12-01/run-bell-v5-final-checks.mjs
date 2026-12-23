import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
const root = fileURLToPath(new URL('../../../../', import.meta.url));
const base = 'tasks/campaign-refactor/evidence/2026-12-01/';
const script = base + 'verify-bell-v5-final.mjs';
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
let n = 1;
while (fs.existsSync(root + base + `bell-v5-final-${String(n).padStart(2, '0')}.execution.json`)) n++;
const prefix = root + base + `bell-v5-final-${String(n).padStart(2, '0')}`;
const startedAt = new Date().toISOString();
const scriptSha256 = sha(fs.readFileSync(root + script));
const p = spawnSync(process.execPath, [script], { cwd: root, encoding: 'utf8', timeout: 60000, maxBuffer: 4 * 1024 * 1024 });
fs.writeFileSync(prefix + '.stdout.txt', p.stdout || '', { flag: 'wx' });
fs.writeFileSync(prefix + '.stderr.txt', p.stderr || '', { flag: 'wx' });
const result = {
  executable: process.execPath, argv: [script], cwd: root, node: process.version,
  startedAt, endedAt: new Date().toISOString(), exitCode: p.status, signal: p.signal,
  error: p.error?.message ?? null, scriptSha256,
  sourceUnchanged: scriptSha256 === sha(fs.readFileSync(root + script)),
  stdoutSha256: sha(Buffer.from(p.stdout || '')), stderrSha256: sha(Buffer.from(p.stderr || '')),
};
fs.writeFileSync(prefix + '.execution.json', JSON.stringify(result, null, 2) + '\n', { flag: 'wx' });
console.log(JSON.stringify({ ...result, execution: prefix + '.execution.json', stdout: p.stdout, stderr: p.stderr }));
process.exitCode = p.status ?? 1;
