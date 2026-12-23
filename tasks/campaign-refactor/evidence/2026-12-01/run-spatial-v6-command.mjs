import fs from 'node:fs';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
const root = fileURLToPath(new URL('../../../../', import.meta.url));
const base = 'tasks/campaign-refactor/evidence/2026-12-01/';
const [name, ...argv] = process.argv.slice(2);
if (!/^[a-z0-9-]+$/.test(name ?? '') || !argv.length) throw Error('Name followed by Node argv required');
const prefix = root + base + name;
if (['.execution.json', '.stdout.txt', '.stderr.txt'].some(s => fs.existsSync(prefix + s))) throw Error('Fresh evidence name required');
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const script = argv[0], before = fs.existsSync(root + script) ? sha(fs.readFileSync(root + script)) : null;
const startedAt = new Date().toISOString();
const stdout = fs.createWriteStream(prefix + '.stdout.txt', { flags: 'wx' });
const stderr = fs.createWriteStream(prefix + '.stderr.txt', { flags: 'wx' });
const child = spawn(process.execPath, argv, { cwd: root, windowsHide: true, shell: false, stdio: ['ignore', 'pipe', 'pipe'] });
child.stdout.on('data', b => { stdout.write(b); process.stdout.write(b); });
child.stderr.on('data', b => { stderr.write(b); process.stderr.write(b); });
let error;
child.on('error', e => { error = e.message; });
child.on('close', async (exitCode, signal) => {
  await Promise.all([new Promise(r => stdout.end(r)), new Promise(r => stderr.end(r))]);
  const after = fs.existsSync(root + script) ? sha(fs.readFileSync(root + script)) : null;
  fs.writeFileSync(prefix + '.execution.json', JSON.stringify({ executable: process.execPath, argv, cwd: root, node: process.version,
    startedAt, endedAt: new Date().toISOString(), exitCode, signal, error: error ?? null,
    scriptSha256Before: before, scriptSha256After: after, sourceUnchanged: before === after,
    stdoutSha256: sha(fs.readFileSync(prefix + '.stdout.txt')), stderrSha256: sha(fs.readFileSync(prefix + '.stderr.txt')),
  }, null, 2) + '\n', { flag: 'wx' });
  process.exitCode = exitCode ?? 1;
});
