import { BLOOD_NIGHT } from '@/config/chapter-one-config';
import { CHAPTER_SECRETS } from '@/config/chapter-secret-config';
import { CARD_REWARDS } from '@/config/card-config';
import { makeMoveResolver } from '@/gameplay/collision/move-resolver';

describe('five-minute chapter route', () => {
  test('the first northbound keyboard approach does not trap a new player on a decorative wall', () => {
    const move = makeMoveResolver({ x: 22, y: 22 }, BLOOD_NIGHT.layout!.obstacles);
    let position = { ...BLOOD_NIGHT.playerStart };
    for (let i = 0; i < 360; i++) {
      const delta = move(position, { x: 0, y: -200 / 60 });
      position = { x: position.x + delta.x, y: position.y + delta.y };
    }
    expect(position.y).toBeLessThan(3000);
  });
  test('six four-encounter sections, six rewards and optional secrets are distinct content', () => {
    const sections = BLOOD_NIGHT.sections!;
    expect(sections).toHaveLength(6);
    expect(sections.map((s) => s.afterDefeated)).toEqual(CARD_REWARDS.map((r) => r.afterDefeated));
    expect(sections.reduce((sum, s) => sum + s.targetSeconds, 0)).toBe(300);
    expect(sections.every((s) => s.encounterCount === 4)).toBe(true);
    expect(new Set(BLOOD_NIGHT.enemyEncounters.map((enemy) => enemy.label)).size).toBe(24);
    expect(new Set(BLOOD_NIGHT.enemyEncounters.map((enemy) => enemy.config?.weaponId)).size).toBe(5);
    expect(CHAPTER_SECRETS).toHaveLength(3);
    expect(CHAPTER_SECRETS.every((secret) => secret.afterDefeated < 24)).toBe(true);
  });
  test('six expanded story districts have 18 enterable buildings and five named courtyard mini-bosses', () => {
    const layout = BLOOD_NIGHT.layout!;
    expect(layout.bounds).toMatchObject({ width: 21600, height: 4400 });
    expect(layout.buildings).toHaveLength(18);
    expect(layout.buildings.every((building) => building.name && building.story.length > 12)).toBe(true);
    expect(layout.buildings.map((building) => building.districtId)).toContain('south-gate');
    const bosses = BLOOD_NIGHT.enemyEncounters.filter((encounter) => encounter.storyIntro);
    expect(bosses).toHaveLength(5);
    expect(bosses.every((encounter) => encounter.storyIntro!.dialogue.length >= 2)).toBe(true);
    expect(BLOOD_NIGHT.intro.some((line) => line.includes('师兄'))).toBe(true);
  });
  test('each building has a walkable open entrance that connects the courtyard to its interior', () => {
    const move = makeMoveResolver({ x: 22, y: 22 }, BLOOD_NIGHT.layout!.obstacles);
    for (const building of BLOOD_NIGHT.layout!.buildings) {
      const { x, y, width, height } = building.footprint;
      const outside = { x: building.entrance.x, y: y + height + 80 };
      const inside = { x: building.entrance.x, y: y + height - 100 };
      for (const point of [outside, inside]) {
        expect(BLOOD_NIGHT.layout!.obstacles.some((box) => point.x >= box.x - 22
          && point.x <= box.x + box.width + 22 && point.y >= box.y - 22 && point.y <= box.y + box.height + 22)).toBe(false);
      }
      let position = outside;
      for (let iteration = 0; iteration < 200; iteration++) {
        const dx = inside.x - position.x;
        const dy = inside.y - position.y;
        if (Math.hypot(dx, dy) <= 1) break;
        const step = Math.min(3, Math.hypot(dx, dy));
        const allowed = move(position, { x: dx / Math.hypot(dx, dy) * step, y: dy / Math.hypot(dx, dy) * step });
        position = { x: position.x + allowed.x, y: position.y + allowed.y };
      }
      expect(Math.hypot(position.x - inside.x, position.y - inside.y)).toBeLessThanOrEqual(1);
      expect(width).toBeGreaterThanOrEqual(500);
    }
  });
  test('all spawns, supplies, checkpoints and secrets stand outside walls and lethal areas', () => {
    const points = [BLOOD_NIGHT.playerStart, ...BLOOD_NIGHT.enemyEncounters.map((e) => e.position),
      ...BLOOD_NIGHT.weaponPickups.map((p) => p.position), ...BLOOD_NIGHT.checkpoints!.map((p) => p.position), ...CHAPTER_SECRETS.map((s) => s.position)];
    for (const p of points) {
      for (const box of [...BLOOD_NIGHT.layout!.obstacles, ...BLOOD_NIGHT.hazards!.map((h) => h.bounds)]) {
        if (p.x >= box.x - 22 && p.x <= box.x + box.width + 22 && p.y >= box.y - 22 && p.y <= box.y + box.height + 22)
          throw new Error(`Blocked authored point ${JSON.stringify(p)} overlaps ${JSON.stringify(box)}`);
      }
    }
  });
  test('authored trails are traversable by the actual movement resolver without teleportation', () => {
    const move = makeMoveResolver({ x: 22, y: 22 }, BLOOD_NIGHT.layout!.obstacles);
    let position = { ...BLOOD_NIGHT.playerStart }; let totalDistance = 0;
    const route = BLOOD_NIGHT.layout!.routes![0];
    for (const target of route.slice(1)) {
      let iterations = 0;
      const maxSteps = Math.ceil(Math.hypot(target.x - position.x, target.y - position.y) / (200 / 60)) + 5;
      while (Math.hypot(target.x - position.x, target.y - position.y) > 1 && iterations++ < maxSteps) {
        const dx = target.x - position.x, dy = target.y - position.y, distance = Math.hypot(dx, dy);
        const step = Math.min(200 / 60, distance);
        const allowed = move(position, { x: dx / distance * step, y: dy / distance * step });
        totalDistance += Math.hypot(allowed.x, allowed.y);
        position = { x: position.x + allowed.x, y: position.y + allowed.y };
      }
      const remaining = Math.hypot(target.x - position.x, target.y - position.y);
      expect({ target, remaining }).toMatchObject({ remaining: expect.any(Number) });
      if (remaining > 1) throw new Error(`Route ${JSON.stringify(target)} from ${JSON.stringify(position)} remains ${remaining}`);
    }
    expect(totalDistance).toBeGreaterThan(40000);
    expect(totalDistance).toBeLessThan(70000);
  });
  test('every building and its side path belongs to its own district, away from the main fights', () => {
    const move = makeMoveResolver({ x: 22, y: 22 }, BLOOD_NIGHT.layout!.obstacles);
    for (const building of BLOOD_NIGHT.layout!.buildings) {
      const section = BLOOD_NIGHT.sections!.find((item) => item.id === building.districtId)!;
      expect(building.footprint.x).toBeGreaterThanOrEqual(section.bounds.x + 100);
      expect(building.footprint.x + building.footprint.width).toBeLessThanOrEqual(section.bounds.x + section.bounds.width - 100);
      let position = { ...building.approach[0] };
      for (const target of building.approach.slice(1)) {
        for (let i = 0; i < 3000 && Math.hypot(target.x - position.x, target.y - position.y) > 1; i++) {
          const dx = target.x - position.x, dy = target.y - position.y, length = Math.hypot(dx, dy);
          const step = Math.min(3, length), allowed = move(position, { x: dx / length * step, y: dy / length * step });
          position = { x: position.x + allowed.x, y: position.y + allowed.y };
        }
        expect(Math.hypot(target.x - position.x, target.y - position.y)).toBeLessThanOrEqual(1);
      }
    }
  });
});
