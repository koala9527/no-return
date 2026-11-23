import { CHAPTER_ONE_GRAYBOX } from '@/config/chapter-one-graybox';
import { stepGrayboxActor, validateGrayboxSpec, type CampaignGrayboxSpec } from '@/gameplay/level/campaign-graybox';
import { validateCampaignChapter } from '@/gameplay/level/campaign-contract';

const sample = (): CampaignGrayboxSpec => JSON.parse(JSON.stringify(CHAPTER_ONE_GRAYBOX));
const codes = (spec: CampaignGrayboxSpec): string[] => validateGrayboxSpec(spec).map(issue => issue.code);

function walk(spec: CampaignGrayboxSpec, start: { x: number; y: number }, targets: { x: number; y: number }[]) {
  let position = { ...start };
  for (const target of targets) {
    for (let step = 0; step < 10000 && Math.hypot(target.x - position.x, target.y - position.y) > 0.01; step++) {
      const dx = target.x - position.x, dy = target.y - position.y;
      const divisor = Math.max(Math.hypot(dx, dy), spec.moveSpeed / 60);
      position = stepGrayboxActor(spec, position, { x: dx / divisor, y: dy / divisor }, 1000 / 60);
    }
    expect(Math.hypot(target.x - position.x, target.y - position.y)).toBeLessThan(0.01);
  }
  return position;
}

describe('chapter-one independently authored graybox', () => {
  test('完整四场剧情、入口出口、检查点与 NPC 通过契约和灰盒校验', () => {
    expect(validateGrayboxSpec(sample())).toEqual([]);
    const { chapter } = CHAPTER_ONE_GRAYBOX;
    expect(chapter.map.id).toBe('blood-night-graybox-v1');
    expect(chapter.encounters.map(e => [e.id, e.role])).toEqual([
      ['luo-hui', 'mini-boss'], ['duan-su', 'mini-boss'], ['a-que', 'mini-boss'], ['shen-ji-ming', 'boss'],
    ]);
    expect(chapter.checkpoints).toHaveLength(4);
    expect(chapter.map.collisions.length).toBeGreaterThan(10);
    expect(CHAPTER_ONE_GRAYBOX.npcSpawns.map(npc => npc.name)).toEqual(expect.arrayContaining(['阿禾', '胡杏娘']));
  });

  test('真实移动解算器能逐段穿过门洞走完主路与回流支路', () => {
    const spec = sample();
    let distance = 0;
    for (const route of spec.chapter.routes) {
      walk(spec, route.points[0], route.points.slice(1));
      for (let i = 1; i < route.points.length; i++) distance += Math.hypot(route.points[i].x - route.points[i - 1].x, route.points[i].y - route.points[i - 1].y);
    }
    expect(distance).toBeGreaterThan(16000);
    expect(spec.chapter.routes.some(route => route.from === 'herb-garden')).toBe(true);
  });

  test('正殿结束后有实体路线回接药圃，再沿伤员疏散道下山', () => {
    const { chapter } = sample();
    const returnRoute = chapter.routes.find(route => route.id === 'temple-to-evacuation');
    expect(returnRoute).toMatchObject({ from: 'main-temple', to: 'herb-garden' });
    expect(chapter.routes.find(route => route.id === 'evacuation-to-exit')).toMatchObject({
      from: 'herb-garden', to: chapter.exitLocationId,
    });
    expect(CHAPTER_ONE_GRAYBOX.exit.y).toBeGreaterThan(CHAPTER_ONE_GRAYBOX.playerStart.y - 100);
  });

  test('同一地点的进出路线端点不能隔墙只在节点图上相接', () => {
    const spec = sample();
    spec.chapter.routes.find(route => route.id === 'approach-archive')!.points[0] = { x: 3300, y: 6200 };
    spec.chapter.map.collisions.push({ x: 3650, y: 5700, width: 30, height: 1200 });
    expect(validateCampaignChapter(spec.chapter)).toEqual([]);
    expect(codes(spec)).toContain('DISCONNECTED_ROUTE_HANDOFF');
  });

  test.each(['playerStart', 'exit'] as const)('%s 不能落在墙内、危险区或世界之外', key => {
    const spec = sample(); spec[key] = { x: -100, y: 10 };
    expect(codes(spec)).toContain(key === 'playerStart' ? 'INVALID_PLAYER_START' : 'INVALID_EXIT');
    const blocked = sample(); blocked.chapter.map.hazards.push({ x: blocked[key].x - 40, y: blocked[key].y - 40, width: 80, height: 80 });
    expect(codes(blocked)).toContain(key === 'playerStart' ? 'INVALID_PLAYER_START' : 'INVALID_EXIT');
  });

  test('NPC 的 ID、地点、出生位置、事实和文本引用须完整', () => {
    const spec = sample(); spec.npcSpawns.push({ ...spec.npcSpawns[0] });
    expect(codes(spec)).toContain('DUPLICATE_NPC');
    const missing = sample(); missing.npcSpawns[0].locationId = 'missing';
    expect(codes(missing)).toContain('MISSING_REFERENCE');
    const fact = sample(); fact.npcSpawns[0].prerequisiteFacts = ['unwritten'];
    expect(codes(fact)).toContain('MISSING_FACT');
    const text = sample(); text.npcSpawns[0].lines = [];
    expect(codes(text)).toContain('EMPTY_CONTENT');
  });

  test('NPC 出生点不能在墙或危险区域', () => {
    for (const kind of ['collisions', 'hazards'] as const) {
      const spec = sample(), npc = spec.npcSpawns[0];
      spec.chapter.map[kind].push({ x: npc.position.x - 50, y: npc.position.y - 50, width: 100, height: 100 });
      expect(codes(spec)).toContain('INVALID_NPC_SPAWN');
    }
  });

  test('NPC 和玩家不能仅因地点可达，就被误判为围墙内出生点可达', () => {
    const spec = sample(), npc = spec.npcSpawns[0];
    const { x, y } = npc.position;
    spec.chapter.map.collisions.push(
      { x: x - 100, y: y - 100, width: 200, height: 10 },
      { x: x - 100, y: y + 90, width: 200, height: 10 },
      { x: x - 100, y: y - 100, width: 10, height: 200 },
      { x: x + 90, y: y - 100, width: 10, height: 200 },
    );
    expect(codes(spec)).toContain('UNREACHABLE_NPC');
  });

  test('地图标签和移动速度都是可验证的数据', () => {
    const spec = sample(); spec.moveSpeed = Number.NaN;
    expect(codes(spec)).toContain('INVALID_MOVE_SPEED');
    const labels = sample(); delete labels.labels['south-gate'];
    expect(codes(labels)).toContain('MISSING_LABEL');
  });
});

describe('stepGrayboxActor absolute movement', () => {
  test('返回绝对新坐标、保留模拟摇杆幅度、不改变输入数据', () => {
    const spec = sample(), from = { ...spec.playerStart };
    const before = JSON.stringify(spec);
    const moved = stepGrayboxActor(spec, from, { x: 0.5, y: 0 }, 100);
    expect(moved.x).toBeCloseTo(from.x + spec.moveSpeed * 0.05, 8);
    expect(moved.y).toBe(from.y);
    expect(from).toEqual(spec.playerStart);
    expect(JSON.stringify(spec)).toBe(before);
  });

  test('斜向输入不会更快', () => {
    const spec = sample(), from = spec.playerStart;
    const straight = stepGrayboxActor(spec, from, { x: 1, y: 0 }, 100);
    const diagonal = stepGrayboxActor(spec, from, { x: 1, y: 1 }, 100);
    expect(Math.hypot(diagonal.x - from.x, diagonal.y - from.y)).toBeCloseTo(Math.hypot(straight.x - from.x, straight.y - from.y), 7);
  });

  test('大 delta 分步检测不能越过 1 像素薄墙，且超大 delta 有工作量上限', () => {
    const spec = sample(), from = { ...spec.playerStart };
    spec.moveSpeed = 1000;
    spec.chapter.map.collisions.push({ x: from.x + 60, y: from.y - 150, width: 1, height: 300 });
    const moved = stepGrayboxActor(spec, from, { x: 1, y: 0 }, 1000000000);
    expect(moved.x + spec.chapter.map.actorRadius).toBeLessThanOrEqual(from.x + 60);
    expect(moved.x).toBeGreaterThan(from.x);
    const open = sample(); open.moveSpeed = 1000;
    const capped = stepGrayboxActor(open, from, { x: 1, y: 0 }, 1000000000);
    expect(capped.x - from.x).toBeCloseTo(250, 6);
  });

  test('沿墙滑动保留未被阻挡方向', () => {
    const spec = sample(), from = { ...spec.playerStart };
    spec.chapter.map.collisions.push({ x: from.x + 23, y: from.y - 150, width: 10, height: 300 });
    const moved = stepGrayboxActor(spec, from, { x: 1, y: -1 }, 100);
    expect(moved.x).toBe(from.x);
    expect(moved.y).toBeLessThan(from.y);
  });

  test('世界边界按角色碰撞半径钳制', () => {
    const spec = sample();
    const b = spec.chapter.map.worldBounds, r = spec.chapter.map.actorRadius;
    expect(stepGrayboxActor(spec, { x: b.x + r, y: b.y + r }, { x: -1, y: -1 }, 100)).toEqual({ x: b.x + r, y: b.y + r });
    expect(stepGrayboxActor(spec, { x: b.x + b.width - r, y: b.y + b.height - r }, { x: 1, y: 1 }, 100)).toEqual({ x: b.x + b.width - r, y: b.y + b.height - r });
  });

  test.each(['left', 'right', 'top', 'bottom'] as const)('%s 边界外向斜移不得在钳制后嵌入墙角，反向沿边仍可滑动', edge => {
    const spec = sample();
    const { width, height } = spec.chapter.map.worldBounds;
    const cases = {
      left: { from: { x: 22, y: 127 }, wall: { x: 43, y: 150, width: 20, height: 200 }, toward: { x: -1, y: 1 }, away: { x: -1, y: -1 } },
      right: { from: { x: width - 22, y: 127 }, wall: { x: width - 63, y: 150, width: 20, height: 200 }, toward: { x: 1, y: 1 }, away: { x: 1, y: -1 } },
      top: { from: { x: 127, y: 22 }, wall: { x: 150, y: 43, width: 200, height: 20 }, toward: { x: 1, y: -1 }, away: { x: -1, y: -1 } },
      bottom: { from: { x: 127, y: height - 22 }, wall: { x: 150, y: height - 63, width: 200, height: 20 }, toward: { x: 1, y: 1 }, away: { x: -1, y: 1 } },
    };
    const { from, wall, toward, away } = cases[edge];
    spec.chapter.map.collisions.push(wall);
    expect(validateGrayboxSpec(spec)).toEqual([]);
    expect(stepGrayboxActor(spec, from, toward, 16)).toEqual(from);
    const sliding = stepGrayboxActor(spec, from, away, 16);
    const distance = spec.moveSpeed * 0.016 / Math.SQRT2;
    if (edge === 'left' || edge === 'right') {
      expect(sliding.x).toBe(from.x);
      expect(sliding.y).toBeCloseTo(from.y - distance, 8);
    } else {
      expect(sliding.y).toBe(from.y);
      expect(sliding.x).toBeCloseTo(from.x - distance, 8);
    }
  });

  test.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY])('无效或非正 delta %s 不推进角色', delta => {
    const spec = sample(); expect(stepGrayboxActor(spec, spec.playerStart, { x: 1, y: 0 }, delta)).toEqual(spec.playerStart);
  });

  test.each([{ x: Number.NaN, y: 0 }, { x: 0, y: Number.NEGATIVE_INFINITY }])('非有限输入 %j 不污染坐标', input => {
    const spec = sample(); expect(stepGrayboxActor(spec, spec.playerStart, input, 16)).toEqual(spec.playerStart);
    expect(stepGrayboxActor(spec, input, { x: 0, y: 0 }, 16)).toEqual(spec.playerStart);
  });
});
