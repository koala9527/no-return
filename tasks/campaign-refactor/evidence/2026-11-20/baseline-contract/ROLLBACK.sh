#!/usr/bin/env bash
set -euo pipefail
if [ "$#" -ne 1 ]; then
  echo "Usage: ROLLBACK.sh ABSOLUTE_WORKSPACE_OR_ROLLBACK_COPY" >&2
  exit 2
fi
node - "$1" "$(dirname "$0")/rollback-manifest.json" <<'NODE'
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const root = fs.realpathSync(path.resolve(process.argv[2]));
const manifest = JSON.parse(fs.readFileSync(process.argv[3], 'utf8'));
const workspace = fs.realpathSync(manifest.workspace);
const marker = path.join(root, '.campaign-contract-rollback-copy');
if (root !== workspace && (!fs.existsSync(marker) || fs.readFileSync(marker, 'utf8') !== manifest.workspace)) {
  throw new Error('Target is neither the recorded workspace nor its marked rollback copy');
}
const hash = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const resolveFile = file => {
  const target = path.resolve(root, file);
  if (!target.startsWith(root + path.sep)) throw new Error(`Path escapes target: ${file}`);
  return target;
};
for (const entry of [...manifest.createdFiles, ...manifest.unchangedFiles]) {
  if (hash(resolveFile(entry.file)) !== entry.sha256) throw new Error(`Hash drift; left files intact: ${entry.file}`);
}
for (const entry of manifest.createdFiles) fs.unlinkSync(resolveFile(entry.file));
for (const entry of manifest.unchangedFiles) {
  if (hash(resolveFile(entry.file)) !== entry.sha256) throw new Error(`Baseline changed: ${entry.file}`);
}
console.log(`ROLLBACK PASS: ${manifest.createdFiles.length} new files removed; ${manifest.unchangedFiles.length} baseline source hashes preserved`);
NODE
