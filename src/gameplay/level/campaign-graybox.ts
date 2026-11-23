import type { AABB, Vec2 } from '@/gameplay/collision/types';
import { makeMoveResolver } from '@/gameplay/collision/move-resolver';
import { normalizeMoveInput } from '@/gameplay/player/movement';
import { validateCampaignChapter, type CampaignChapter, type CampaignValidationIssue } from './campaign-contract';

/** 可独立游走、校验的故事灰盒；几何数据不代表已经贴合生成位图。 */
export interface CampaignGrayboxSpec {
  chapter: CampaignChapter;
  playerStart: Vec2;
  exit: Vec2;
  moveSpeed: number;
  labels: Record<string, string>;
  npcSpawns: {
    id: string;
    name: string;
    locationId: string;
    position: Vec2;
    prerequisiteFacts: string[];
    lines: string[];
  }[];
}

const MAX_DELTA_MS = 250;
const MAX_STEP = 4;
const finitePoint = (point: Vec2): boolean => Number.isFinite(point.x) && Number.isFinite(point.y);
const contains = (box: AABB, point: Vec2, radius = 0): boolean => finitePoint(point)
  && point.x - radius >= box.x && point.y - radius >= box.y
  && point.x + radius <= box.x + box.width && point.y + radius <= box.y + box.height;

/** 校验故事契约、可站立出生点，以及出生点至本地点路线的实际几何连通性。 */
export function validateGrayboxSpec(spec: CampaignGrayboxSpec): CampaignValidationIssue[] {
  const chapter = spec.chapter;
  const issues = validateCampaignChapter(chapter);
  const issue = (code: string, target: string, message: string): void => { issues.push({ code, target, message }); };
  const { worldBounds, actorRadius } = chapter.map;
  if (!Number.isFinite(spec.moveSpeed) || spec.moveSpeed <= 0) {
    issue('INVALID_MOVE_SPEED', chapter.id, '灰盒移动速度必须为有限正数');
  }
  for (const location of chapter.locations) {
    if (!spec.labels[location.id]?.trim()) issue('MISSING_LABEL', location.id, '故事地点须有中文显示名');
  }
  // 无效地图交由基础契约报告；避免把无效半径带入采样循环。
  if (!Number.isFinite(actorRadius) || actorRadius <= 0
    || ![worldBounds.x, worldBounds.y, worldBounds.width, worldBounds.height].every(Number.isFinite)
    || worldBounds.width < actorRadius * 2 || worldBounds.height < actorRadius * 2) return issues;

  const blocks = [...chapter.map.collisions, ...chapter.map.hazards];
  const move = makeMoveResolver({ x: actorRadius, y: actorRadius }, blocks);
  const standable = (point: Vec2): boolean => contains(worldBounds, point, actorRadius) && !blocks.some(box =>
    point.x + actorRadius >= box.x && point.x - actorRadius <= box.x + box.width
    && point.y + actorRadius >= box.y && point.y - actorRadius <= box.y + box.height);
  const pathIsClear = (from: Vec2, target: Vec2): boolean => {
    if (!standable(from) || !standable(target)) return false;
    const distance = Math.hypot(target.x - from.x, target.y - from.y);
    const steps = Math.max(1, Math.ceil(distance / Math.min(MAX_STEP, actorRadius)));
    const delta = { x: (target.x - from.x) / steps, y: (target.y - from.y) / steps };
    let current = { ...from };
    for (let step = 0; step < steps; step++) {
      const allowed = move(current, delta);
      if (allowed.x !== delta.x || allowed.y !== delta.y) return false;
      current = { x: current.x + allowed.x, y: current.y + allowed.y };
      if (!standable(current)) return false;
    }
    return true;
  };
  // 节点图只证明地点 ID 相连；这里再证明相邻路线在地点内部确有几何接头。
  for (const location of chapter.locations) {
    const endpoints = chapter.routes.flatMap(route => [
      ...(route.from === location.id && route.points.length ? [route.points[0]] : []),
      ...(route.to === location.id && route.points.length ? [route.points[route.points.length - 1]] : []),
    ]);
    if (endpoints.length < 2) continue;
    const points = chapter.routes.flatMap(route => route.points).filter(point => contains(location.bounds, point) && standable(point));
    const seen: Vec2[] = [endpoints[0]];
    for (let i = 0; i < seen.length; i++) {
      for (const point of points) {
        if (!seen.some(known => known.x === point.x && known.y === point.y) && pathIsClear(seen[i], point)) seen.push(point);
      }
    }
    if (endpoints.some(endpoint => !seen.some(point => point.x === endpoint.x && point.y === endpoint.y))) {
      issue('DISCONNECTED_ROUTE_HANDOFF', location.id, '地点进出路线的端点隔墙，须补充可走的本地连接点');
    }
  }
  const canJoinRoute = (point: Vec2, locationId: string): boolean => {
    const location = chapter.locations.find(item => item.id === locationId);
    if (!location) return false;
    const candidates = chapter.routes.flatMap(route => route.points).filter(target =>
      contains(location.bounds, target) && standable(target));
    return candidates.some(target => pathIsClear(point, target));
  };
  const checkPosition = (point: Vec2, locationId: string, target: string, invalidCode: string, unreachableCode: string): void => {
    const location = chapter.locations.find(item => item.id === locationId);
    if (!standable(point) || !location || !contains(location.bounds, point, actorRadius)) {
      issue(invalidCode, target, '落点必须在自身地点可站立的安全区域');
    } else if (!canJoinRoute(point, locationId)) {
      issue(unreachableCode, target, '落点被几何阻挡，未接通本地点的故事路线');
    }
  };
  checkPosition(spec.playerStart, chapter.entryLocationId, 'playerStart', 'INVALID_PLAYER_START', 'UNREACHABLE_PLAYER_START');
  checkPosition(spec.exit, chapter.exitLocationId, 'exit', 'INVALID_EXIT', 'UNREACHABLE_EXIT');
  for (const checkpoint of chapter.checkpoints) {
    checkPosition(checkpoint.position, checkpoint.locationId, checkpoint.id, 'INVALID_CHECKPOINT', 'UNREACHABLE_CHECKPOINT');
  }
  const facts = new Set([...chapter.initialFacts, ...chapter.outcomes.flatMap(outcome => outcome.facts)]);
  const npcIds = new Set<string>();
  for (const npc of spec.npcSpawns) {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(npc.id)) issue('INVALID_ID', npc.id, 'NPC 须使用稳定 ID');
    if (npcIds.has(npc.id)) issue('DUPLICATE_NPC', npc.id, 'NPC ID 重复');
    npcIds.add(npc.id);
    if (!chapter.locations.some(location => location.id === npc.locationId)) {
      issue('MISSING_REFERENCE', npc.id, `NPC 地点不存在：${npc.locationId}`);
    }
    if (!npc.name.trim() || !npc.lines.length || npc.lines.some(line => !line.trim())) {
      issue('EMPTY_CONTENT', npc.id, 'NPC 姓名与对白不能为空');
    }
    for (const fact of npc.prerequisiteFacts) {
      if (!facts.has(fact)) issue('MISSING_FACT', npc.id, `NPC 前置事实不存在：${fact}`);
    }
    checkPosition(npc.position, npc.locationId, npc.id, 'INVALID_NPC_SPAWN', 'UNREACHABLE_NPC');
  }
  return issues;
}

/**
 * 按毫秒推进角色并返回绝对坐标；沿墙滑动、世界边界和薄墙均逐小步解算。
 * 单次最多模拟 250ms，暂停后的首帧不会形成超长跳跃或无界采样循环。
 */
export function stepGrayboxActor(spec: CampaignGrayboxSpec, from: Vec2, input: Vec2, deltaMs: number): Vec2 {
  if (!finitePoint(from)) return { ...spec.playerStart };
  const { worldBounds: bounds, actorRadius: radius } = spec.chapter.map;
  const clamp = (point: Vec2): Vec2 => ({
    x: Math.max(bounds.x + radius, Math.min(bounds.x + bounds.width - radius, point.x)),
    y: Math.max(bounds.y + radius, Math.min(bounds.y + bounds.height - radius, point.y)),
  });
  let current = clamp(from);
  if (!Number.isFinite(deltaMs) || deltaMs <= 0 || !finitePoint(input)
    || !Number.isFinite(spec.moveSpeed) || spec.moveSpeed <= 0) return current;
  const direction = normalizeMoveInput(input);
  const seconds = Math.min(deltaMs, MAX_DELTA_MS) / 1000;
  const displacement = { x: direction.x * spec.moveSpeed * seconds, y: direction.y * spec.moveSpeed * seconds };
  const steps = Math.max(1, Math.ceil(Math.hypot(displacement.x, displacement.y) / MAX_STEP));
  const delta = { x: displacement.x / steps, y: displacement.y / steps };
  const move = makeMoveResolver({ x: radius, y: radius }, spec.chapter.map.collisions);
  for (let step = 0; step < steps; step++) {
    // 先截断越界分量，避免验墙后再钳制坐标时凭空补上一段未经检测的横移。
    const target = clamp({ x: current.x + delta.x, y: current.y + delta.y });
    const allowed = move(current, { x: target.x - current.x, y: target.y - current.y });
    current = { x: current.x + allowed.x, y: current.y + allowed.y };
  }
  return current;
}
