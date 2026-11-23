#!/usr/bin/env sh
set -eu
if [ "$#" -ne 1 ]; then
  echo "Usage: ROLLBACK.sh ABSOLUTE_TARGET_COPY" >&2
  exit 2
fi
node - "$1" "$(dirname "$0")/baseline-provenance.json" <<'NODE'
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
if (!path.isAbsolute(process.argv[2])) throw new Error('Target copy must be an absolute file path');
const target = fs.realpathSync(process.argv[2]);
const baseline = fs.realpathSync(path.resolve(process.argv[3]));
if (target === baseline || !fs.statSync(target).isFile()) throw new Error('Invalid rollback target copy');
const original = fs.readFileSync(baseline);
if (sha(original) !== 'fc22bfa107cf6897d2f59a5ef81f8a88d97232ac094f291d5f7121891a53a0f8') throw new Error('Pristine sibling bytes changed');
if (sha(fs.readFileSync(target)) !== '5f6c4906f0b4e926b9c9d86327bcafcd0223834ffd285c95e63a79abee1a283a') throw new Error('Target does not match the changed copy');
fs.writeFileSync(target, original);
if (sha(fs.readFileSync(target)) !== 'fc22bfa107cf6897d2f59a5ef81f8a88d97232ac094f291d5f7121891a53a0f8') throw new Error('Restored hash mismatch');
console.log('ROLLBACK PASS: decodedRgbSha256 restored to pristine recorded bytes');
console.log('RESTORED_SHA256: fc22bfa107cf6897d2f59a5ef81f8a88d97232ac094f291d5f7121891a53a0f8');
NODE
