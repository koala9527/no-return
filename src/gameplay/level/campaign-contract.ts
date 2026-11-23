import type { AABB, Vec2 } from '@/gameplay/collision/types';
import { makeMoveResolver } from '@/gameplay/collision/move-resolver';

/** 新故事地图的数据契约；独立于旧版遭遇计数及 Phaser 场景。 */
export interface CampaignChapter {
  id: string;
  map: { id: string; worldBounds: AABB; actorRadius: number; collisions: AABB[]; hazards: AABB[] };
  entryLocationId: string;
  exitLocationId: string;
  initialFacts: string[];
  locations: { id: string; bounds: AABB }[];
  routes: { id: string; from: string; to: string; points: Vec2[] }[];
  checkpoints: { id: string; locationId: string; position: Vec2 }[];
  dialogues: { id: string; lines: string[] }[];
  moves: { id: string; startupFrames: number; activeFrames: number; recoveryFrames: number }[];
  rewards: { id: string; cardId: string; title: string }[];
  outcomes: { id: string; facts: string[]; text: string }[];
  encounters: CampaignEncounter[];
}

export interface CampaignEncounter {
  id: string;
  chapterId: string;
  role: 'mini-boss' | 'boss';
  locationId: string;
  spawn: Vec2;
  trigger: AABB;
  /** 已验证可走、以出生点为终点的本地接近路线。远程触发须另立契约。 */
  approachRouteId: string;
  prerequisiteFacts: string[];
  dialogueId: string;
  moveId: string;
  outcomeId: string;
  rewardId: string;
  safeCheckpointId: string;
}

export interface CampaignValidationIssue { code: string; target: string; message: string }

const finitePoint = (p: Vec2): boolean => Number.isFinite(p.x) && Number.isFinite(p.y);
const validRect = (b: AABB): boolean => finitePoint(b) && Number.isFinite(b.width)
  && Number.isFinite(b.height) && b.width > 0 && b.height > 0;
const contains = (b: AABB, p: Vec2, radius = 0): boolean => finitePoint(p)
  && p.x - radius >= b.x && p.y - radius >= b.y
  && p.x + radius <= b.x + b.width && p.y + radius <= b.y + b.height;

/** 返回全部数据问题，便于工具在没有运行场景的环境中拦截错误。 */
export function validateCampaignChapter(chapter: CampaignChapter): CampaignValidationIssue[] {
  const issues: CampaignValidationIssue[] = [];
  const issue = (code: string, target: string, message: string): void => { issues.push({ code, target, message }); };
  const unique = (items: { id: string }[], namespace: string): void => {
    const ids = new Set<string>();
    for (const { id } of items) {
      if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) issue('INVALID_ID', namespace, `无效稳定 ID：${id}`);
      if (ids.has(id)) issue('DUPLICATE_ID', namespace, `重复 ID：${id}`);
      ids.add(id);
    }
  };
  for (const name of ['locations', 'routes', 'checkpoints', 'dialogues', 'moves', 'rewards', 'outcomes', 'encounters'] as const) {
    unique(chapter[name], name);
  }
  const ref = (items: { id: string }[], id: string, target: string): void => {
    if (!items.some(item => item.id === id)) issue('MISSING_REFERENCE', target, `引用不存在：${id}`);
  };
  const world = chapter.map.worldBounds;
  const radius = chapter.map.actorRadius;
  if (!validRect(world) || !Number.isFinite(radius) || radius <= 0) {
    issue('INVALID_MAP', chapter.map.id, '地图必须有有效世界矩形及角色碰撞半径');
    return issues;
  }
  const blocks = [...chapter.map.collisions, ...chapter.map.hazards];
  const standable = (p: Vec2): boolean => contains(world, p, radius) && !blocks.some(b =>
    p.x + radius >= b.x && p.x - radius <= b.x + b.width
    && p.y + radius >= b.y && p.y - radius <= b.y + b.height);
  const validWorldRect = (b: AABB): boolean => validRect(b) && contains(world, b)
    && contains(world, { x: b.x + b.width, y: b.y + b.height });
  for (const block of blocks) if (!validWorldRect(block)) issue('INVALID_MAP', chapter.map.id, '碰撞或危险区超出地图或尺寸无效');
  for (const location of chapter.locations) {
    if (!validWorldRect(location.bounds)) issue('INVALID_LOCATION', location.id, '故事地点必须在地图内');
  }
  ref(chapter.locations, chapter.entryLocationId, 'entryLocationId');
  ref(chapter.locations, chapter.exitLocationId, 'exitLocationId');
  for (const point of chapter.checkpoints) {
    ref(chapter.locations, point.locationId, point.id);
    const location = chapter.locations.find(item => item.id === point.locationId);
    if (!standable(point.position) || (location && !contains(location.bounds, point.position, radius))) {
      issue('INVALID_CHECKPOINT', point.id, '安全落点必须位于自身地点的可站立区域');
    }
  }
  for (const dialogue of chapter.dialogues) {
    if (!dialogue.lines.length || dialogue.lines.some(line => !line.trim())) issue('EMPTY_CONTENT', dialogue.id, '对白不能为空');
  }
  for (const move of chapter.moves) {
    if (![move.startupFrames, move.activeFrames, move.recoveryFrames].every(n => Number.isInteger(n) && n > 0)) {
      issue('INVALID_MOVE', move.id, '招式三段帧数必须为正整数');
    }
  }
  for (const reward of chapter.rewards) {
    if (!reward.cardId.trim() || !reward.title.trim()) issue('EMPTY_CONTENT', reward.id, '奖励必须声明固定卡 ID 和名称');
  }
  const facts = new Set(chapter.initialFacts);
  for (const outcome of chapter.outcomes) {
    if (!outcome.facts.length || !outcome.text.trim()) issue('EMPTY_CONTENT', outcome.id, '战果必须推动至少一个事实并有收束文本');
    for (const fact of outcome.facts) {
      if (!fact.trim() || facts.has(fact)) issue('AMBIGUOUS_FACT', outcome.id, `事实来源重复或为空：${fact}`);
      facts.add(fact);
    }
  }
  for (const encounter of chapter.encounters) {
    if (encounter.chapterId !== chapter.id) issue('CHAPTER_MISMATCH', encounter.id, '遭遇的章节 ID 不匹配');
    ref(chapter.locations, encounter.locationId, encounter.id);
    ref(chapter.dialogues, encounter.dialogueId, encounter.id);
    ref(chapter.moves, encounter.moveId, encounter.id);
    ref(chapter.outcomes, encounter.outcomeId, encounter.id);
    ref(chapter.rewards, encounter.rewardId, encounter.id);
    ref(chapter.checkpoints, encounter.safeCheckpointId, encounter.id);
    ref(chapter.routes, encounter.approachRouteId, encounter.id);
    const location = chapter.locations.find(item => item.id === encounter.locationId);
    if (!standable(encounter.spawn) || (location && !contains(location.bounds, encounter.spawn, radius))) {
      issue('INVALID_SPAWN', encounter.id, '出生点必须位于自身地点可站立区域，不能贴墙、越界或位于危险区');
    }
    const trigger = encounter.trigger;
    if (!validWorldRect(trigger) || !contains(trigger, encounter.spawn)
      || (location && (!contains(location.bounds, trigger)
        || !contains(location.bounds, { x: trigger.x + trigger.width, y: trigger.y + trigger.height })))) {
      issue('INVALID_TRIGGER', encounter.id, '本地触发区必须完整位于遭遇地点内，并包含交手落点');
    }
  }
  const producers = new Map<string, string>();
  for (const encounter of chapter.encounters) {
    const outcome = chapter.outcomes.find(item => item.id === encounter.outcomeId);
    for (const fact of outcome?.facts ?? []) {
      if (producers.has(fact)) issue('AMBIGUOUS_FACT', encounter.id, `多个遭遇提交同一事实：${fact}`);
      producers.set(fact, encounter.id);
    }
  }
  for (const encounter of chapter.encounters) {
    for (const fact of encounter.prerequisiteFacts) {
      if (!chapter.initialFacts.includes(fact) && !producers.has(fact)) issue('MISSING_FACT', encounter.id, `缺少可提交的前置事实来源：${fact}`);
    }
  }
  const visited = new Set<string>(), active = new Set<string>();
  const visit = (id: string): void => {
    if (active.has(id)) { issue('CYCLIC_PREREQUISITE', id, '遭遇前置事实存在依赖循环'); return; }
    if (visited.has(id)) return;
    active.add(id);
    for (const fact of chapter.encounters.find(item => item.id === id)?.prerequisiteFacts ?? []) {
      const producer = producers.get(fact);
      if (producer) visit(producer);
    }
    active.delete(id); visited.add(id);
  };
  for (const encounter of chapter.encounters) visit(encounter.id);
  const validRoutes: CampaignChapter['routes'] = [];
  const move = makeMoveResolver({ x: radius, y: radius }, blocks);
  for (const route of chapter.routes) {
    ref(chapter.locations, route.from, route.id); ref(chapter.locations, route.to, route.id);
    const from = chapter.locations.find(location => location.id === route.from);
    const to = chapter.locations.find(location => location.id === route.to);
    if (route.points.length < 2 || route.points.some(p => !standable(p)) || !from || !to
      || !contains(from.bounds, route.points[0]) || !contains(to.bounds, route.points[route.points.length - 1])) {
      issue('INVALID_ROUTE', route.id, '路线须有可站立的有限坐标，且两端进入声明的地点'); continue;
    }
    let blocked = false;
    for (let segment = 1; segment < route.points.length && !blocked; segment++) {
      let current = { ...route.points[segment - 1] };
      const target = route.points[segment];
      const distance = Math.hypot(target.x - current.x, target.y - current.y);
      const steps = Math.ceil(distance / Math.min(4, radius));
      for (let step = 0; step < steps; step++) {
        const remaining = Math.hypot(target.x - current.x, target.y - current.y);
        const length = Math.min(Math.min(4, radius), remaining);
        const desired = remaining > 0 ? { x: (target.x - current.x) * length / remaining, y: (target.y - current.y) * length / remaining } : { x: 0, y: 0 };
        const allowed = move(current, desired);
        if (allowed.x !== desired.x || allowed.y !== desired.y) { blocked = true; break; }
        current = { x: current.x + allowed.x, y: current.y + allowed.y };
      }
    }
    if (blocked) issue('BLOCKED_ROUTE', route.id, '路线被碰撞或危险区域阻断');
    else validRoutes.push(route);
  }
  for (const encounter of chapter.encounters) {
    const approach = validRoutes.find(route => route.id === encounter.approachRouteId);
    const end = approach?.points[approach.points.length - 1];
    if (!approach || approach.to !== encounter.locationId || !end
      || end.x !== encounter.spawn.x || end.y !== encounter.spawn.y) {
      issue('INVALID_APPROACH', encounter.id, '遭遇必须引用一条已验证可走、到达本地点且终点等于出生点的接近路线');
    }
  }
  const reachable = (start: string, backwards: boolean): Set<string> => {
    const seen = new Set([start]), queue = [start];
    for (let i = 0; i < queue.length; i++) {
      for (const route of validRoutes) {
        if ((backwards ? route.to : route.from) !== queue[i]) continue;
        const next = backwards ? route.from : route.to;
        if (!seen.has(next)) { seen.add(next); queue.push(next); }
      }
    }
    return seen;
  };
  const fromEntry = reachable(chapter.entryLocationId, false);
  const toExit = reachable(chapter.exitLocationId, true);
  for (const location of chapter.locations) {
    if (!fromEntry.has(location.id)) issue('UNREACHABLE_LOCATION', location.id, '入口无法抵达此故事地点');
    if (!toExit.has(location.id)) issue('NO_EXIT_ROUTE', location.id, '此故事地点没有返回出口的合法路线');
  }
  return issues;
}
