#!/usr/bin/env bash
set -eu
# Only reverse this agent's additive scene in an explicit isolated checkout copy.
# Parent main.ts wiring must be reverted as part of the parent transaction.
fixture_root="${1:?Pass the isolated checkout root to test rollback}"
scene_file="$fixture_root/src/scenes/campaign-map-lab-scene.ts"
expected_sha="0b056f92b1c255196a64cdcc5322fbdb33be5cf74e0bfad879852fd705215191"
if [ ! -f "$scene_file" ]; then
  printf '%s\n' 'ROLLBACK PASS: additive scene is absent'
  exit 0
fi
actual_sha="$(sha256sum "$scene_file" | cut -d ' ' -f 1)"
if [ "$actual_sha" != "$expected_sha" ]; then
  printf '%s\n' 'ROLLBACK STOP: scene has changed since this checkpoint' >&2
  exit 2
fi
rm -- "$scene_file"
printf '%s\n' 'ROLLBACK PASS: additive scene is absent'
