/**
 * EXAMPLE unit test — demonstrates the project's test conventions.
 *
 * File naming:     [system]_[feature]_test.ts   (this file: example_test.ts)
 * Function naming: test_[scenario]_[expected]
 *
 * ⚠️ PLACEHOLDER: This inlines the HUD F1 formula so the suite is green before any
 * src/ exists. When the HUD durability module is implemented, DELETE the local copy
 * below and import the real function instead, e.g.:
 *     import { fillFraction } from '@/ui/hud/durability';
 * (see design/gdd/hud-system.md §Formulas — F1)
 */

// --- placeholder: replace with `import { fillFraction } from '@/ui/hud/durability'` ---
function fillFraction(durabilityPercent: number, areaFloor: number): number {
  const clampedPct = Math.max(0, Math.min(100, durabilityPercent));
  return areaFloor + (1 - areaFloor) * (clampedPct / 100);
}
// -------------------------------------------------------------------------------------

describe('HUD F1 — durability fill_fraction', () => {
  const AREA_FLOOR = 0.12; // illustrative default; real value lives in Tuning Knobs

  test('test_percent50_returns_0_56', () => {
    // long_saber 50/100 → φ = 0.12 + 0.88 × 0.50 = 0.56 (GDD worked example)
    expect(fillFraction(50, AREA_FLOOR)).toBeCloseTo(0.56, 6);
  });

  test('test_percent10_returns_0_208', () => {
    // dual_blades 6/60 → P=10 → φ = 0.12 + 0.88 × 0.10 = 0.208
    expect(fillFraction(10, AREA_FLOOR)).toBeCloseTo(0.208, 6);
  });

  test('test_over100_clamps_to_full', () => {
    expect(fillFraction(150, AREA_FLOOR)).toBeCloseTo(1.0, 6);
  });

  test('test_percent0_returns_floor', () => {
    // At P=0 the weapon breaks (owned by WEAPON_BROKEN elsewhere); F1 itself returns the floor.
    expect(fillFraction(0, AREA_FLOOR)).toBeCloseTo(AREA_FLOOR, 6);
  });
});
