import { CHAPTER_ONE_CAMPAIGN } from '@/config/chapter-one-campaign';
import { validateCampaignChapter, type CampaignChapter } from '@/gameplay/level/campaign-contract';

const sample = (): CampaignChapter => JSON.parse(JSON.stringify(CHAPTER_ONE_CAMPAIGN));
const codes = (chapter: CampaignChapter): string[] => validateCampaignChapter(chapter).map(issue => issue.code);

describe('campaign encounter contract', () => {
  test('罗回契约的地图世界坐标、出场和战果引用完整，独立于旧版关卡', () => {
    expect(validateCampaignChapter(sample())).toEqual([]);
    expect(CHAPTER_ONE_CAMPAIGN.map).toMatchObject({
      id: 'blood-night-contract-fixture', worldBounds: { x: 0, y: 0, width: 8192, height: 8192 },
    });
    expect(CHAPTER_ONE_CAMPAIGN.encounters[0]).toMatchObject({
      id: 'luo-hui', chapterId: 'blood-night', locationId: 'south-gate', role: 'mini-boss',
      spawn: { x: 4096, y: 6400 },
    });
  });

  test('拒绝重复的遭遇 ID', () => {
    const c = sample(); c.encounters.push({ ...c.encounters[0] });
    expect(codes(c)).toContain('DUPLICATE_ID');
  });

  test.each(['dialogueId', 'moveId', 'outcomeId', 'rewardId', 'safeCheckpointId', 'locationId', 'approachRouteId'] as const)(
    '拒绝缺失资源或引用 %s', field => {
      const c = sample(); Object.assign(c.encounters[0], { [field]: 'missing-resource' });
      expect(codes(c)).toContain('MISSING_REFERENCE');
    },
  );

  test('拒绝跨章错误登记', () => {
    const c = sample(); c.encounters[0].chapterId = 'lone-city';
    expect(codes(c)).toContain('CHAPTER_MISMATCH');
  });

  test.each([
    { x: 10000, y: 6400 }, { x: 810, y: 810 }, { x: 10, y: 100 }, { x: Number.NaN, y: 6400 },
  ])('拒绝越界、碰撞或非有限出生坐标 %j', spawn => {
    const c = sample(); c.encounters[0].spawn = spawn;
    expect(codes(c)).toContain('INVALID_SPAWN');
  });

  test('出生点不得落在危险机关区域', () => {
    const c = sample(); c.map.hazards.push({ x: 4064, y: 6368, width: 64, height: 64 });
    expect(codes(c)).toContain('INVALID_SPAWN');
  });

  test('触发区须位于同一地图内', () => {
    const c = sample(); c.encounters[0].trigger.width = 20000;
    expect(codes(c)).toContain('INVALID_TRIGGER');
  });

  test('触发区须属于遭遇地点并包含交手落点，远程错误触发不能通过', () => {
    const c = sample(); c.encounters[0].trigger = { x: 100, y: 100, width: 30, height: 30 };
    expect(codes(c)).toContain('INVALID_TRIGGER');
  });

  test('四面围住出生点而路线仅经过地点边缘时不能声称可接近交手', () => {
    const c = sample();
    c.map.collisions.push(
      { x: 3996, y: 6300, width: 200, height: 10 },
      { x: 3996, y: 6490, width: 200, height: 10 },
      { x: 3996, y: 6300, width: 10, height: 200 },
      { x: 4186, y: 6300, width: 10, height: 200 },
    );
    c.routes[0].points = [{ x: 4096, y: 7360 }, { x: 3300, y: 6800 }];
    c.routes[1].points = [{ x: 3300, y: 6800 }, { x: 5376, y: 6800 }, { x: 5376, y: 5248 }];
    expect(codes(c)).toContain('INVALID_APPROACH');
  });

  test('接近路线必须以该遭遇的真实出生点为终点', () => {
    const c = sample(); c.routes[0].points[1] = { x: 3300, y: 6800 };
    expect(codes(c)).toContain('INVALID_APPROACH');
  });

  test('接近路线必须声明到达该遭遇的地点', () => {
    const c = sample(); Object.assign(c.encounters[0], { approachRouteId: 'respite-to-drainage' });
    expect(codes(c)).toContain('INVALID_APPROACH');
  });

  test('被碰撞阻挡的接近路线即使终点仍是出生点也不能通过', () => {
    const c = sample(); c.map.collisions.push({ x: 4000, y: 6656, width: 192, height: 192 });
    expect(codes(c)).toContain('BLOCKED_ROUTE');
    expect(codes(c)).toContain('INVALID_APPROACH');
  });

  test('安全落点须可站立', () => {
    const c = sample(); c.checkpoints[0].position = { x: 810, y: 810 };
    expect(codes(c)).toContain('INVALID_CHECKPOINT');
  });

  test('前置事实必须为初始事实或一个已声明战果', () => {
    const c = sample(); c.encounters[0].prerequisiteFacts = ['unwritten-fact'];
    expect(codes(c)).toContain('MISSING_FACT');
  });

  test('只声明但未接入任何遭遇的战果不能提供前置事实', () => {
    const c = sample();
    c.outcomes.push({ id: 'unreachable-outcome', facts: ['orphan-fact'], text: '未接线的战果。' });
    c.encounters[0].prerequisiteFacts = ['orphan-fact'];
    expect(codes(c)).toContain('MISSING_FACT');
  });

  test('拒绝自引用和相互依赖的战果循环', () => {
    const c = sample();
    c.encounters[0].prerequisiteFacts = ['drainage-open'];
    expect(codes(c)).toContain('CYCLIC_PREREQUISITE');
    c.outcomes.push({ id: 'second-outcome', facts: ['second-fact'], text: '第二处故事战果。' });
    c.encounters.push({ ...c.encounters[0], id: 'second-encounter', outcomeId: 'second-outcome', prerequisiteFacts: ['drainage-open'] });
    c.encounters[0].prerequisiteFacts = ['second-fact'];
    expect(codes(c)).toContain('CYCLIC_PREREQUISITE');
  });

  test('拒绝无法从入口到达或无法回归主路的故事地点', () => {
    const c = sample(); c.routes = c.routes.filter(route => route.to !== 'respite');
    expect(codes(c)).toContain('UNREACHABLE_LOCATION');
    const d = sample(); d.routes = d.routes.filter(route => route.from !== 'respite');
    expect(codes(d)).toContain('NO_EXIT_ROUTE');
  });

  test('主路连线必须避开实际碰撞，不只验证连线 ID', () => {
    const c = sample(); c.map.collisions.push({ x: 4000, y: 6656, width: 192, height: 192 });
    expect(codes(c)).toContain('BLOCKED_ROUTE');
  });

  test('路线几何端点必须实际位于声明的故事地点', () => {
    const c = sample(); c.routes[0].points[0] = { x: 2000, y: 2000 };
    expect(codes(c)).toContain('INVALID_ROUTE');
  });

  test('空对白、没有事实的战果和重复事实来源不能过关', () => {
    const c = sample(); c.dialogues[0].lines = [];
    expect(codes(c)).toContain('EMPTY_CONTENT');
    const d = sample(); d.outcomes[0].facts = [];
    expect(codes(d)).toContain('EMPTY_CONTENT');
    const e = sample(); e.outcomes.push({ ...e.outcomes[0], id: 'duplicate-producer' });
    expect(codes(e)).toContain('AMBIGUOUS_FACT');
  });
});
