#!/usr/bin/env bash
set -euo pipefail
if [[ $# -ne 1 ]]; then
  printf '%s\n' 'Usage: ROLLBACK.sh PATH_TO_REPOSITORY_OR_VERIFICATION_COPY' >&2
  exit 2
fi
cd -- "$1"
if [[ ! -e .git && ! -f .map-pipeline-rollback-copy ]]; then
  printf '%s\n' 'Expected repository or marked verification copy' >&2
  exit 2
fi
sha256sum -c <<'HASHES'
4a081c661fb40d020b03428b22800ee9bb529bb71cec442d6747f9f8a83a09fa  tools/map-pipeline.mjs
d0f5e7836eb88d73f55c01470e24be399b59637f219c18d1a55c0ecdaa9fc659  tests/tools/map-pipeline.test.mjs
HASHES
rm -- tools/map-pipeline.mjs tests/tools/map-pipeline.test.mjs
test ! -e tools/map-pipeline.mjs
test ! -e tests/tools/map-pipeline.test.mjs
printf '%s\n' 'ROLLBACK_OK: additive tool and test files restored to absent baseline'
