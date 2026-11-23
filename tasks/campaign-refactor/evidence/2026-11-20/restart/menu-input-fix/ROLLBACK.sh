#!/usr/bin/env bash
set -eu
fixture_root="${1:?Pass an isolated checkout root}"
script_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
test "$(sha256sum "$fixture_root/src/gameplay/input/keyboard-event-gate.ts" | cut -d ' ' -f 1)" = "8848b0394d933db5116fa48e2c26edc58f882467186b466c5700fe09d3586f01" || { printf '%s\n' 'ROLLBACK STOP: changed file src/gameplay/input/keyboard-event-gate.ts' >&2; exit 2; }
test "$(sha256sum "$fixture_root/tests/unit/input/keyboard_event_gate_test.ts" | cut -d ' ' -f 1)" = "13793a4f6c4d4a04bc54439e19bf0dda5711e17175cd6909daba0990d3cf7130" || { printf '%s\n' 'ROLLBACK STOP: changed file tests/unit/input/keyboard_event_gate_test.ts' >&2; exit 2; }
test "$(sha256sum "$fixture_root/src/scenes/battle-scene.ts" | cut -d ' ' -f 1)" = "1763a455ceb341d4a26c6426808f94ac9856ccbcb0af1654f177ca6abf90155d" || { printf '%s\n' 'ROLLBACK STOP: changed file src/scenes/battle-scene.ts' >&2; exit 2; }
test "$(sha256sum "$fixture_root/src/scenes/campaign-map-lab-scene.ts" | cut -d ' ' -f 1)" = "0b056f92b1c255196a64cdcc5322fbdb33be5cf74e0bfad879852fd705215191" || { printf '%s\n' 'ROLLBACK STOP: changed file src/scenes/campaign-map-lab-scene.ts' >&2; exit 2; }
cp -- "$script_dir/before/src/scenes/battle-scene.ts" "$fixture_root/src/scenes/battle-scene.ts"
cp -- "$script_dir/before/src/scenes/campaign-map-lab-scene.ts" "$fixture_root/src/scenes/campaign-map-lab-scene.ts"
rm -- "$fixture_root/src/gameplay/input/keyboard-event-gate.ts"
rm -- "$fixture_root/tests/unit/input/keyboard_event_gate_test.ts"
printf '%s\n' 'ROLLBACK PASS: menu and graybox event handlers restored; new gate and test absent'
