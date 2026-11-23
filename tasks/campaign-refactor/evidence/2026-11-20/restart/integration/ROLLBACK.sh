#!/usr/bin/env bash
set -euo pipefail
if [ "$#" -ne 1 ]; then
  echo "Usage: ROLLBACK.sh ABSOLUTE_WORKSPACE_OR_MARKED_COPY" >&2
  exit 2
fi
node - "$1" "$(dirname "$0")/rollback-manifest.json" <<'NODE'
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const manifestPath = path.resolve(process.argv[3]);
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
const root = fs.realpathSync(path.resolve(process.argv[2]));
const workspace = fs.realpathSync(manifest.workspace);
const marker = path.join(root, '.campaign-graybox-rollback-copy');
if (root !== workspace && (!fs.existsSync(marker) || fs.readFileSync(marker, 'utf8') !== manifest.workspace)) {
  throw new Error('Target is neither the recorded workspace nor its marked verification copy');
}
const within = (base, relative) => {
  const file = path.resolve(base, relative);
  if (!file.startsWith(base + path.sep)) throw new Error(`Path escapes target: ${relative}`);
  return file;
};
const hash = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const evidence = path.dirname(manifestPath);
// Validate every target and original snapshot before applying any rollback operation.
for (const entry of manifest.files) {
  if (hash(within(root, entry.file)) !== entry.modifiedSha256) throw new Error(`Hash drift: ${entry.file}`);
  if (entry.baselineSha256 !== null && hash(within(evidence, `baseline/${entry.file}`)) !== entry.baselineSha256) {
    throw new Error(`Baseline snapshot changed: ${entry.file}`);
  }
}
for (const entry of manifest.preservedFiles) {
  if (hash(within(root, entry.file)) !== entry.sha256) throw new Error(`Preserved file changed: ${entry.file}`);
}
let restored = 0, removed = 0;
for (const entry of manifest.files) {
  const file = within(root, entry.file);
  if (entry.baselineSha256 === null) { fs.unlinkSync(file); removed++; }
  else { fs.copyFileSync(within(evidence, `baseline/${entry.file}`), file); restored++; }
}
for (const entry of manifest.files) {
  const file = within(root, entry.file);
  if (entry.baselineSha256 === null ? fs.existsSync(file) : hash(file) !== entry.baselineSha256) {
    throw new Error(`Rollback verification failed: ${entry.file}`);
  }
}
for (const entry of manifest.preservedFiles) {
  if (hash(within(root, entry.file)) !== entry.sha256) throw new Error(`Preserved file changed after rollback: ${entry.file}`);
}
console.log(`ROLLBACK PASS: ${restored} original files restored; ${removed} new files removed; ${manifest.preservedFiles.length} baseline hashes preserved`);
console.log('RESTORED STATUS: original main entry and task documents restored; campaign graybox code and test absent; A02 contract and legacy source unchanged');
NODE
