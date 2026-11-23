#!/usr/bin/env bash
set -euo pipefail
if [[ $# -ne 1 ]]; then
  printf '%s\n' 'Usage: ROLLBACK.sh ABSOLUTE_TARGET_ROOT' >&2
  exit 2
fi
script_dir="$(cd -- "$(dirname -- "$0")" && pwd)"
node - "$1" "$script_dir" <<'NODE'
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const [targetArg, snapshotArg] = process.argv.slice(2);
assert(path.isAbsolute(targetArg), 'Expected absolute target path');
const root = fs.realpathSync(targetArg), snapshot = fs.realpathSync(snapshotArg);
assert(fs.existsSync(path.join(root, '.git')) || fs.existsSync(path.join(root, '.goal-status-rollback-copy')), 'Target identity missing');
const parse = p => JSON.parse(fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, ''));
const hash = b => crypto.createHash('sha256').update(b).digest('hex');
const entries = parse(path.join(snapshot, 'transaction-manifest.json'));
const scoped = (base, file) => {
  const full = path.resolve(base, file), rel = path.relative(base, full);
  assert(rel && !rel.startsWith('..') && !path.isAbsolute(rel), 'Path outside target');
  return full;
};
for (const item of entries) {
  assert.equal(hash(fs.readFileSync(scoped(root, item.file))), item.modifiedSha256, `Target drift: ${item.file}`);
  if (item.beforeSha256) assert.equal(hash(fs.readFileSync(scoped(path.join(snapshot, 'before'), item.file))), item.beforeSha256);
}
let restored = 0, removed = 0;
for (const item of entries) {
  const destination = scoped(root, item.file);
  if (item.beforeSha256) {
    fs.copyFileSync(scoped(path.join(snapshot, 'before'), item.file), destination);
    assert.equal(hash(fs.readFileSync(destination)), item.beforeSha256);
    restored++;
  } else {
    fs.unlinkSync(destination);
    assert.equal(fs.existsSync(destination), false);
    removed++;
  }
}
console.log(`ROLLBACK PASS: ${restored} document files restored; ${removed} audit file removed; hashes match`);
NODE
