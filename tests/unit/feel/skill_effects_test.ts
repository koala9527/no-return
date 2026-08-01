import { SkillEffects } from '@/gameplay/feel/skill-effects';
import { FEEL_CONFIG } from '@/config/feel-config';

describe('SkillEffects', () => {
  test('parry burst snapshots its position and expires deterministically', () => {
    const effects = new SkillEffects();
    const position = { x: 10, y: 20 };
    effects.triggerParry(position, { x: 1, y: 0 });
    position.x = 999;
    expect(effects.getBursts()[0].position.x).toBe(10);
    for (let i = 0; i < FEEL_CONFIG.skillFx.burst.parryFrames; i++) effects.step();
    expect(effects.getBursts()).toHaveLength(0);
  });

  test('block and parry use distinct lifetimes', () => {
    const effects = new SkillEffects();
    effects.triggerBlock({ x: 0, y: 0 }, { x: 0, y: -1 });
    effects.triggerParry({ x: 0, y: 0 }, { x: 0, y: -1 });
    for (let i = 0; i < FEEL_CONFIG.skillFx.burst.blockFrames; i++) effects.step();
    expect(effects.getBursts().map((burst) => burst.kind)).toEqual(['parry']);
  });

  test('reset clears all active effects', () => {
    const effects = new SkillEffects();
    effects.triggerParry({ x: 1, y: 2 }, { x: 1, y: 0 });
    effects.reset();
    expect(effects.getBursts()).toHaveLength(0);
  });
});
