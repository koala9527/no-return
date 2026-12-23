import type { AABB, Vec2 } from '@/gameplay/collision/types';
import { aabbOverlap } from '@/gameplay/collision/overlap';
import type { EnemyConfig } from '@/gameplay/ai/types';
import type { HazardSpec } from '@/gameplay/environment/hazard-field';
import type { CampaignEncounter, CampaignValidationIssue } from './campaign-contract';
import { validateGrayboxSpec, type CampaignGrayboxSpec } from './campaign-graybox';
import type { LevelWeaponId } from './types';
import type {
  ChapterFixedCardDefinition,
  StoryDraftNode,
  StorySecretDefinition,
} from '@/config/chapter-one-cards';

/** 受剧情事实控制的动态门障；在所需事实提交前作为真实实体碰撞阻挡。 */
export interface CampaignGateSpec {
  id: string;
  label: string;
  bounds: AABB;
  openWhenFacts: string[];
  closedHint: string;
}

/**
 * 可复用道岔/机关开关（D01 孤城「空轨」及 G02 终战复用）。
 * 切换时同步更新启用/停用的 Hazard ID 与碰撞阻挡，确保画面与判定严格一致。
 */
export interface CampaignSwitchSpec {
  id: string;
  encounterId: string;
  label: string;
  position: Vec2;
  radius: number;
  initialDiverted: boolean;
  primaryHazardIds: number[];
  divertedHazardIds: number[];
  primaryGateBounds?: AABB;
  divertedGateBounds?: AABB;
}

/**
 * 可复用布帘/真身提示机关（D02 黑市「压低帘脚」及 G02 终战复用）。
 * 按确定性周期切换压低帘脚的真身位置，不依赖颜色或音效单独提示。
 */
export interface CampaignCurtainDecoySpec {
  encounterId: string;
  cycleFrames: number;
  curtains: { id: string; bounds: AABB; label: string }[];
  trueOrder: number[];
}

/** 计算给定逻辑帧下各扇布帘的真假帘脚状态（纯函数）。 */
export function solveCurtainHemState(
  spec: CampaignCurtainDecoySpec,
  frame: number,
): {
  activeIndex: number;
  trueCurtainId: string;
  curtains: { id: string; bounds: AABB; label: string; isTrueHem: boolean }[];
} {
  const safeFrame = Number.isFinite(frame) && frame >= 0 ? Math.floor(frame) : 0;
  const orderLen = Math.max(1, spec.trueOrder.length);
  const step = Math.floor(safeFrame / Math.max(1, spec.cycleFrames)) % orderLen;
  const rawIdx = spec.trueOrder[step] ?? 0;
  const activeIndex = ((rawIdx % spec.curtains.length) + spec.curtains.length) % spec.curtains.length;
  return {
    activeIndex,
    trueCurtainId: spec.curtains[activeIndex]?.id ?? '',
    curtains: spec.curtains.map((c, idx) => ({
      id: c.id,
      bounds: { ...c.bounds },
      label: c.label,
      isTrueHem: idx === activeIndex,
    })),
  };
}

/** 单个遭遇的 2D 战斗与机关配置（零心诀可通）。 */
export interface CampaignEncounterCombatSpec {
  encounterId: string;
  weaponId: LevelWeaponId;
  enemyConfig: EnemyConfig;
  hazardSpecs: HazardSpec[];
  disarmText: string;
  arenaBounds?: AABB;
}

/**
 * 可复用风向机关（E01 北荒「顺旗偏锋」及 G02 终战第二轮·驱离复用）。
 * 两个风向各有对应迎风危险带与恒定背风石湾安全区。
 */
export interface CampaignWindSpec {
  encounterId: string;
  cycleFrames: number;
  directions: ('east' | 'west')[];
  windHazardIdsByDir: Record<'east' | 'west', number[]>;
  leeSafeZones: { id: string; label: string; bounds: AABB }[];
}

export function solveWindState(
  spec: CampaignWindSpec,
  frame: number,
): {
  direction: 'east' | 'west';
  activeHazardIds: number[];
  disabledHazardIds: number[];
  leeSafeZones: { id: string; label: string; bounds: AABB }[];
} {
  const safeFrame = Number.isFinite(frame) && frame >= 0 ? Math.floor(frame) : 0;
  const dirs = spec.directions.length ? spec.directions : (['east', 'west'] as const);
  const idx = Math.floor(safeFrame / Math.max(1, spec.cycleFrames)) % dirs.length;
  const direction = dirs[idx];
  const otherDir = direction === 'east' ? 'west' : 'east';
  return {
    direction,
    activeHazardIds: [...(spec.windHazardIdsByDir[direction] ?? [])],
    disabledHazardIds: [...(spec.windHazardIdsByDir[otherDir] ?? [])],
    leeSafeZones: spec.leeSafeZones.map((z) => ({ id: z.id, label: z.label, bounds: { ...z.bounds } })),
  };
}

/**
 * 可复用三格封步机关（E02 皇城「三格封步」及 G02 终战第二轮·驱离复用）。
 * 用圆/方/菱三种几何形状区分，不依赖颜色或音效单独提示。
 */
export interface CampaignGridStepSpec {
  encounterId: string;
  cycleFrames: number;
  cells: { id: string; label: string; bounds: AABB; shape: 'circle' | 'square' | 'diamond' }[];
  activeSequence: number[];
}

export function solveGridStepState(
  spec: CampaignGridStepSpec,
  frame: number,
): {
  stepIndex: number;
  warningCellId: string;
  activeCellId: string;
  cells: { id: string; label: string; bounds: AABB; shape: 'circle' | 'square' | 'diamond'; phase: 'safe' | 'warning' | 'active' }[];
} {
  const safeFrame = Number.isFinite(frame) && frame >= 0 ? Math.floor(frame) : 0;
  const cycle = Math.max(2, spec.cycleFrames);
  const seqLen = Math.max(1, spec.activeSequence.length);
  const stepIndex = Math.floor(safeFrame / cycle) % seqLen;
  const nextIndex = (stepIndex + 1) % seqLen;
  const local = safeFrame % cycle;
  const activeRaw = spec.activeSequence[stepIndex] ?? 0;
  const nextRaw = spec.activeSequence[nextIndex] ?? 0;
  const cellCount = Math.max(1, spec.cells.length);
  const activeIdx = ((activeRaw % cellCount) + cellCount) % cellCount;
  const warnIdx = ((nextRaw % cellCount) + cellCount) % cellCount;
  const isWarningWindow = local >= Math.floor(cycle * 0.5);

  return {
    stepIndex,
    warningCellId: isWarningWindow ? (spec.cells[warnIdx]?.id ?? '') : '',
    activeCellId: spec.cells[activeIdx]?.id ?? '',
    cells: spec.cells.map((c, idx) => ({
      id: c.id,
      label: c.label,
      bounds: { ...c.bounds },
      shape: c.shape,
      phase: idx === activeIdx ? 'active' : (isWarningWindow && idx === warnIdx ? 'warning' : 'safe'),
    })),
  };
}

/**
 * 可复用三潮改岸机关（E03 沉渡「三潮改岸」及 G02 终战第二轮·驱离复用）。
 * 高岸安全区在低/中/高三种潮位下均不被淹没。
 */
export interface CampaignTideSpec {
  encounterId: string;
  cycleFrames: number;
  levels: ('low' | 'mid' | 'high')[];
  floodBoundsByLevel: Record<'low' | 'mid' | 'high', AABB[]>;
  highBankZones: { id: string; label: string; bounds: AABB }[];
}

export function solveTideState(
  spec: CampaignTideSpec,
  frame: number,
): {
  level: 'low' | 'mid' | 'high';
  floodBounds: AABB[];
  highBankZones: { id: string; label: string; bounds: AABB }[];
} {
  const safeFrame = Number.isFinite(frame) && frame >= 0 ? Math.floor(frame) : 0;
  const levels = spec.levels.length ? spec.levels : (['low', 'mid', 'high'] as const);
  const idx = Math.floor(safeFrame / Math.max(1, spec.cycleFrames)) % levels.length;
  const level = levels[idx];
  return {
    level,
    floodBounds: (spec.floodBoundsByLevel[level] ?? []).map((b) => ({ ...b })),
    highBankZones: spec.highBankZones.map((z) => ({ id: z.id, label: z.label, bounds: { ...z.bounds } })),
  };
}

/**
 * 可复用追墨旧迹机关（F01 纸城「三印回看」及 G03 终战第三轮·销名复用）。
 * 按顺序点亮三处近期脚印预警，末印转暗前给出回头危险区。
 */
export interface CampaignTrailSpec {
  encounterId: string;
  cycleFrames: number;
  marks: { id: string; label: string; bounds: AABB }[];
}

export function solveTrailDangerState(
  spec: CampaignTrailSpec,
  frame: number,
): {
  activeIndex: number;
  activeMarkId: string;
  marks: { id: string; label: string; bounds: AABB; phase: 'dormant' | 'warning' | 'active' }[];
} {
  const safeFrame = Number.isFinite(frame) && frame >= 0 ? Math.floor(frame) : 0;
  const cycle = Math.max(2, spec.cycleFrames);
  const count = Math.max(1, spec.marks.length);
  const activeIndex = Math.floor(safeFrame / cycle) % count;
  const warnIndex = (activeIndex + 1) % count;
  const local = safeFrame % cycle;
  const isWarningWindow = local >= Math.floor(cycle * 0.5);

  return {
    activeIndex,
    activeMarkId: spec.marks[activeIndex]?.id ?? '',
    marks: spec.marks.map((m, idx) => ({
      id: m.id,
      label: m.label,
      bounds: { ...m.bounds },
      phase: idx === activeIndex ? 'active' : (isWarningWindow && idx === warnIndex ? 'warning' : 'dormant'),
    })),
  };
}

/**
 * 可复用折栈退板机关（F03 裂关「石脊退板」及 G03 终战第三轮·销名复用）。
 * 石脊安全区永久不塌，绝不与任何退板区域重叠。
 */
export interface CampaignDropBoardSpec {
  encounterId: string;
  cycleFrames: number;
  boards: { id: string; label: string; bounds: AABB }[];
  dropSequence: number[];
  stoneRidgeSafeZones: { id: string; label: string; bounds: AABB }[];
}

export function solveDropBoardState(
  spec: CampaignDropBoardSpec,
  frame: number,
): {
  droppedBoardId: string;
  warningBoardId: string;
  boards: { id: string; label: string; bounds: AABB; state: 'solid' | 'warning' | 'dropped' }[];
  stoneRidgeSafeZones: { id: string; label: string; bounds: AABB }[];
} {
  const safeFrame = Number.isFinite(frame) && frame >= 0 ? Math.floor(frame) : 0;
  const cycle = Math.max(2, spec.cycleFrames);
  const seqLen = Math.max(1, spec.dropSequence.length);
  const boardCount = Math.max(1, spec.boards.length);
  const stepIdx = Math.floor(safeFrame / cycle) % seqLen;
  const nextIdx = (stepIdx + 1) % seqLen;
  const rawDrop = spec.dropSequence[stepIdx] ?? 0;
  const rawWarn = spec.dropSequence[nextIdx] ?? 0;
  const dropIdx = ((rawDrop % boardCount) + boardCount) % boardCount;
  const warnIdx = ((rawWarn % boardCount) + boardCount) % boardCount;
  const local = safeFrame % cycle;
  const isWarningWindow = local >= Math.floor(cycle * 0.45);

  return {
    droppedBoardId: spec.boards[dropIdx]?.id ?? '',
    warningBoardId: isWarningWindow ? (spec.boards[warnIdx]?.id ?? '') : '',
    boards: spec.boards.map((b, idx) => ({
      id: b.id,
      label: b.label,
      bounds: { ...b.bounds },
      state: idx === dropIdx ? 'dropped' : (isWarningWindow && idx === warnIdx ? 'warning' : 'solid'),
    })),
    stoneRidgeSafeZones: spec.stoneRidgeSafeZones.map((z) => ({
      id: z.id,
      label: z.label,
      bounds: { ...z.bounds },
    })),
  };
}

/** 独立于旧版 24 场首章的新十关竖切配置。 */
export interface CampaignStorySliceSpec {
  graybox: CampaignGrayboxSpec;
  gates: CampaignGateSpec[];
  combatSpecs: CampaignEncounterCombatSpec[];
  switches?: CampaignSwitchSpec[];
  curtainSpecs?: CampaignCurtainDecoySpec[];
  windSpecs?: CampaignWindSpec[];
  gridSpecs?: CampaignGridStepSpec[];
  tideSpecs?: CampaignTideSpec[];
  trailSpecs?: CampaignTrailSpec[];
  dropBoardSpecs?: CampaignDropBoardSpec[];
  finalBossEncounterId?: string;
  fixedCards?: readonly ChapterFixedCardDefinition[];
  draftNodes?: readonly StoryDraftNode[];
  secrets?: readonly StorySecretDefinition[];
  nextChapterHint: {
    chapterId: string;
    title: string;
    reason: string;
  };
}

export type EncounterPhase = 'idle' | 'intro' | 'combat' | 'outcome' | 'resolved';

/** 死亡重开与章节内检查点恢复快照。 */
export interface CampaignStoryRetrySnapshot {
  checkpointId: string;
  checkpointPosition: Vec2;
  committedFacts: string[];
  resolvedEncounterIds: string[];
  grantedRewardIds: string[];
  deaths: number;
  elapsedFrames: number;
}

export interface CommitOutcomeResult {
  committed: boolean;
  encounterId: string | null;
  addedFacts: string[];
  rewardId: string | null;
  checkpointId: string | null;
}

export interface ExitCompletionResult {
  completed: boolean;
  missingFacts: string[];
  hint?: string;
}

const DEFAULT_EXIT_RADIUS = 140;

const containsPoint = (box: AABB, p: Vec2): boolean =>
  Number.isFinite(p.x) && Number.isFinite(p.y)
  && p.x >= box.x && p.y >= box.y
  && p.x <= box.x + box.width && p.y <= box.y + box.height;

const validRect = (b: AABB): boolean =>
  Number.isFinite(b.x) && Number.isFinite(b.y)
  && Number.isFinite(b.width) && Number.isFinite(b.height)
  && b.width > 0 && b.height > 0;

/** 校验灰盒基础契约、动态门障、遭遇战斗配置与出生安全性。 */
export function validateStorySliceSpec(spec: CampaignStorySliceSpec): CampaignValidationIssue[] {
  const issues = validateGrayboxSpec(spec.graybox);
  const issue = (code: string, target: string, message: string): void => {
    issues.push({ code, target, message });
  };
  const { chapter } = spec.graybox;
  const world = chapter.map.worldBounds;
  const radius = chapter.map.actorRadius;
  const knownFacts = new Set([
    ...chapter.initialFacts,
    ...chapter.outcomes.flatMap((o) => o.facts),
  ]);

  const gateIds = new Set<string>();
  for (const gate of spec.gates) {
    if (!gate.id.trim() || gateIds.has(gate.id)) {
      issue('INVALID_GATE', gate.id || 'gate', '门障 ID 必须非空且唯一');
    }
    gateIds.add(gate.id);
    if (!validRect(gate.bounds)
      || gate.bounds.x < world.x || gate.bounds.y < world.y
      || gate.bounds.x + gate.bounds.width > world.x + world.width
      || gate.bounds.y + gate.bounds.height > world.y + world.height) {
      issue('INVALID_GATE_BOUNDS', gate.id, '门障边界必须在世界范围内且宽高为正');
    }
    if (!gate.openWhenFacts.length) {
      issue('INVALID_GATE_FACTS', gate.id, '动态门障必须声明开启所需事实');
    }
    for (const fact of gate.openWhenFacts) {
      if (!knownFacts.has(fact)) {
        issue('MISSING_FACT', gate.id, `门障前置事实不存在：${fact}`);
      }
    }
    for (const encounter of chapter.encounters) {
      const actorBox: AABB = {
        x: encounter.spawn.x - radius,
        y: encounter.spawn.y - radius,
        width: radius * 2,
        height: radius * 2,
      };
      if (validRect(gate.bounds) && aabbOverlap(actorBox, gate.bounds)) {
        issue('SPAWN_IN_GATE', encounter.id, `出生点与动态门障重叠：${gate.id}`);
      }
    }
  }

  const combatIds = new Set<string>();
  for (const combat of spec.combatSpecs) {
    if (combatIds.has(combat.encounterId)) {
      issue('DUPLICATE_COMBAT_SPEC', combat.encounterId, '遭遇战斗配置重复');
    }
    combatIds.add(combat.encounterId);
    const encounter = chapter.encounters.find((e) => e.id === combat.encounterId);
    if (!encounter) {
      issue('MISSING_REFERENCE', combat.encounterId, '战斗配置未对应已声明遭遇');
      continue;
    }
    if (!combat.enemyConfig.attacks.length) {
      issue('INVALID_COMBAT_SPEC', combat.encounterId, '敌人至少需要一个招式');
    }
    if (!combat.disarmText.trim()) {
      issue('EMPTY_CONTENT', combat.encounterId, '战果交械/收束文本不能为空');
    }
    const hazardIds = new Set<number>();
    const actorBox: AABB = {
      x: encounter.spawn.x - radius,
      y: encounter.spawn.y - radius,
      width: radius * 2,
      height: radius * 2,
    };
    for (const h of combat.hazardSpecs) {
      if (hazardIds.has(h.id)) {
        issue('DUPLICATE_HAZARD_ID', combat.encounterId, `机关 ID 重复：${h.id}`);
      }
      hazardIds.add(h.id);
      if (!validRect(h.bounds)
        || h.bounds.x < world.x || h.bounds.y < world.y
        || h.bounds.x + h.bounds.width > world.x + world.width
        || h.bounds.y + h.bounds.height > world.y + world.height) {
        issue('INVALID_HAZARD', combat.encounterId, `机关边界无效：${h.id}`);
      } else if (aabbOverlap(actorBox, h.bounds)) {
        issue('SPAWN_IN_HAZARD', combat.encounterId, `出生点落在机关危险区：${h.id}`);
      }
      if ([h.dormantFrames, h.warningFrames, h.activeFrames].some((n) => !Number.isInteger(n) || n <= 0)) {
        issue('INVALID_HAZARD', combat.encounterId, `机关周期帧数必须为正整数：${h.id}`);
      }
    }
  }

  for (const encounter of chapter.encounters) {
    if (!combatIds.has(encounter.id)) {
      issue('MISSING_COMBAT_SPEC', encounter.id, '每个遭遇都必须有对应的 2D 战斗配置');
    }
  }

  if (!spec.nextChapterHint.chapterId.trim()
    || !spec.nextChapterHint.title.trim()
    || !spec.nextChapterHint.reason.trim()) {
    issue('INVALID_NEXT_CHAPTER_HINT', chapter.id, '章末下章引导信息不能为空');
  }

  for (const sw of spec.switches ?? []) {
    if (!sw.id.trim() || !chapter.encounters.some((e) => e.id === sw.encounterId)) {
      issue('INVALID_SWITCH', sw.id || 'switch', '道岔开关 ID 有效且必须引用已声明遭遇');
    }
    if (!Number.isFinite(sw.radius) || sw.radius <= 0
      || !Number.isFinite(sw.position.x) || !Number.isFinite(sw.position.y)) {
      issue('INVALID_SWITCH', sw.id, '道岔开关坐标与半径必须为有效正数');
    }
    for (const gb of [sw.primaryGateBounds, sw.divertedGateBounds]) {
      if (gb && (!validRect(gb)
        || gb.x < world.x || gb.y < world.y
        || gb.x + gb.width > world.x + world.width
        || gb.y + gb.height > world.y + world.height)) {
        issue('INVALID_SWITCH_GATE', sw.id, '道岔同步阻挡边界必须位于世界范围内且宽高为正');
      }
    }
  }

  for (const curtain of spec.curtainSpecs ?? []) {
    if (!chapter.encounters.some((e) => e.id === curtain.encounterId)) {
      issue('INVALID_CURTAIN', curtain.encounterId, '布帘机关必须引用已声明遭遇');
    }
    if (!curtain.curtains.length || !curtain.trueOrder.length
      || !Number.isInteger(curtain.cycleFrames) || curtain.cycleFrames <= 0) {
      issue('INVALID_CURTAIN', curtain.encounterId, '布帘机关必须有至少一扇布帘、正整数周期与真身序列');
    }
  }

  for (const wind of spec.windSpecs ?? []) {
    if (!chapter.encounters.some((e) => e.id === wind.encounterId)) {
      issue('INVALID_WIND', wind.encounterId, '风向机关必须引用已声明遭遇');
    }
    const combat = spec.combatSpecs.find((c) => c.encounterId === wind.encounterId);
    const windHazards = (combat?.hazardSpecs ?? []).filter((h) =>
      wind.windHazardIdsByDir.east.includes(h.id) || wind.windHazardIdsByDir.west.includes(h.id));
    for (const safe of wind.leeSafeZones) {
      if (!validRect(safe.bounds)) {
        issue('INVALID_WIND_SAFE_ZONE', wind.encounterId, `背风安全区边界无效：${safe.id}`);
        continue;
      }
      if (windHazards.some((h) => aabbOverlap(safe.bounds, h.bounds))) {
        issue('WIND_SAFE_ZONE_UNSAFE', wind.encounterId, `背风安全区与风向危险带重叠：${safe.id}`);
      }
    }
  }

  for (const grid of spec.gridSpecs ?? []) {
    if (!chapter.encounters.some((e) => e.id === grid.encounterId)) {
      issue('INVALID_GRID', grid.encounterId, '三格机关必须引用已声明遭遇');
    }
    if (!grid.cells.length || !grid.activeSequence.length || !Number.isInteger(grid.cycleFrames) || grid.cycleFrames <= 0) {
      issue('INVALID_GRID', grid.encounterId, '三格机关必须有格子、正整数周期与激活序列');
    }
  }

  for (const tide of spec.tideSpecs ?? []) {
    if (!chapter.encounters.some((e) => e.id === tide.encounterId)) {
      issue('INVALID_TIDE', tide.encounterId, '潮位机关必须引用已声明遭遇');
    }
    const allFloods = [
      ...tide.floodBoundsByLevel.low,
      ...tide.floodBoundsByLevel.mid,
      ...tide.floodBoundsByLevel.high,
    ];
    for (const bank of tide.highBankZones) {
      if (!validRect(bank.bounds)) {
        issue('INVALID_TIDE_BANK', tide.encounterId, `高岸安全区边界无效：${bank.id}`);
        continue;
      }
      if (allFloods.some((f) => aabbOverlap(bank.bounds, f))) {
        issue('TIDE_BANK_FLOODED', tide.encounterId, `高岸安全区不得被任一潮位淹没：${bank.id}`);
      }
    }
  }

  for (const trail of spec.trailSpecs ?? []) {
    if (!chapter.encounters.some((e) => e.id === trail.encounterId)) {
      issue('INVALID_TRAIL', trail.encounterId, '旧迹机关必须引用已声明遭遇');
    }
    if (!trail.marks.length || !Number.isInteger(trail.cycleFrames) || trail.cycleFrames <= 0) {
      issue('INVALID_TRAIL', trail.encounterId, '旧迹机关必须包含印迹与正整数周期');
    }
    for (const mark of trail.marks) {
      if (!validRect(mark.bounds)) {
        issue('INVALID_TRAIL_MARK', trail.encounterId, `旧迹边界无效：${mark.id}`);
      }
    }
  }

  for (const drop of spec.dropBoardSpecs ?? []) {
    if (!chapter.encounters.some((e) => e.id === drop.encounterId)) {
      issue('INVALID_DROP_BOARD', drop.encounterId, '退板机关必须引用已声明遭遇');
    }
    if (!drop.boards.length || !drop.dropSequence.length || !Number.isInteger(drop.cycleFrames) || drop.cycleFrames <= 0) {
      issue('INVALID_DROP_BOARD', drop.encounterId, '退板机关必须包含栈板、正整数周期与落板序列');
    }
    for (const board of drop.boards) {
      if (!validRect(board.bounds)) {
        issue('INVALID_DROP_BOARD_RECT', drop.encounterId, `退板边界无效：${board.id}`);
      }
    }
    for (const ridge of drop.stoneRidgeSafeZones) {
      if (!validRect(ridge.bounds)) {
        issue('INVALID_STONE_RIDGE', drop.encounterId, `石脊安全区边界无效：${ridge.id}`);
        continue;
      }
      if (drop.boards.some((b) => validRect(b.bounds) && aabbOverlap(ridge.bounds, b.bounds))) {
        issue('STONE_RIDGE_OVERLAPS_BOARD', drop.encounterId, `石脊安全区不得与任何退板区域重叠：${ridge.id}`);
      }
    }
  }

  if (spec.finalBossEncounterId !== undefined) {
    if (!chapter.encounters.some((e) => e.id === spec.finalBossEncounterId)) {
      issue('INVALID_FINAL_BOSS', spec.finalBossEncounterId || 'final-boss', '终战 Boss 必须引用已声明遭遇');
    }
  }

  return issues;
}

/**
 * 脱离 Phaser 的确定性故事遭遇状态机（B02 核心）。
 *
 * 严格分离：
 * - 战斗击败（`onCombatEnemyDefeated`）：仅进入 `'outcome'` 演出态，**不开路、不发奖、不推进检查点**；
 * - 战果提交（`commitOutcome`）：在收束对白确认后**原子且幂等**地写入事实、解锁门障、发固定奖并推进安全点。
 */
export class CampaignEncounterRuntime {
  private readonly committedFactSet: Set<string>;
  private readonly resolvedSet: Set<string>;
  private readonly rewardSet: Set<string>;
  private readonly observedDialogueIds = new Set<string>();
  private readonly switchStates = new Map<string, boolean>();
  private activeCheckpointState: { id: string; position: Vec2 };
  private currentEncounterId: string | null = null;
  private currentPhase: EncounterPhase = 'idle';
  private deathCount: number;
  private frames: number;
  private completed = false;

  constructor(
    private readonly spec: CampaignStorySliceSpec,
    resume?: CampaignStoryRetrySnapshot,
  ) {
    const { chapter, playerStart } = spec.graybox;
    this.committedFactSet = new Set([
      ...chapter.initialFacts,
      ...(resume?.committedFacts ?? []),
    ]);
    this.resolvedSet = new Set(resume?.resolvedEncounterIds ?? []);
    this.rewardSet = new Set(resume?.grantedRewardIds ?? []);

    if (resume) {
      const validCheckpoint = chapter.checkpoints.find((c) => c.id === resume.checkpointId);
      this.activeCheckpointState = validCheckpoint
        ? { id: validCheckpoint.id, position: { ...validCheckpoint.position } }
        : { id: 'player-start', position: { ...playerStart } };
    } else {
      this.activeCheckpointState = { id: 'player-start', position: { ...playerStart } };
    }

    this.deathCount = typeof resume?.deaths === 'number' && Number.isSafeInteger(resume.deaths) && resume.deaths >= 0
      ? resume.deaths : 0;
    this.frames = typeof resume?.elapsedFrames === 'number' && Number.isSafeInteger(resume.elapsedFrames) && resume.elapsedFrames >= 0
      ? resume.elapsedFrames : 0;
    this.resetSwitches();
  }

  /** 重置本关道岔/机关开关到配置初态。 */
  resetSwitches(): void {
    this.switchStates.clear();
    for (const sw of this.spec.switches ?? []) {
      this.switchStates.set(sw.id, sw.initialDiverted);
    }
  }

  /** 返回当前生效的道岔开关视图清单。 */
  switchViews(encounterId?: string | null): {
    id: string;
    encounterId: string;
    label: string;
    position: Vec2;
    radius: number;
    diverted: boolean;
  }[] {
    return (this.spec.switches ?? [])
      .filter((sw) => encounterId === undefined || sw.encounterId === encounterId)
      .map((sw) => ({
        id: sw.id,
        encounterId: sw.encounterId,
        label: sw.label,
        position: { ...sw.position },
        radius: sw.radius,
        diverted: this.switchStates.get(sw.id) ?? sw.initialDiverted,
      }));
  }

  /** 战斗中在开关半径内切换道岔，同步更新机关与阻挡。 */
  toggleNearbySwitch(playerPos: Vec2): { toggled: boolean; switchId: string | null; diverted: boolean; label?: string } {
    if (this.currentPhase !== 'combat' || !this.currentEncounterId) {
      return { toggled: false, switchId: null, diverted: false };
    }
    for (const sw of this.spec.switches ?? []) {
      if (sw.encounterId !== this.currentEncounterId) continue;
      if (Math.hypot(playerPos.x - sw.position.x, playerPos.y - sw.position.y) <= sw.radius) {
        const next = !(this.switchStates.get(sw.id) ?? sw.initialDiverted);
        this.switchStates.set(sw.id, next);
        return { toggled: true, switchId: sw.id, diverted: next, label: sw.label };
      }
    }
    return { toggled: false, switchId: null, diverted: false };
  }

  /** 计算指定遭遇在当前开关/风向状态下应生效的 Hazard ID 集合。 */
  activeEncounterHazardIds(encounterId: string, frame?: number): Set<number> {
    const combat = this.getCombatSpec(encounterId);
    const active = new Set((combat?.hazardSpecs ?? []).map((h) => h.id));
    for (const sw of this.spec.switches ?? []) {
      if (sw.encounterId !== encounterId) continue;
      const diverted = this.switchStates.get(sw.id) ?? sw.initialDiverted;
      const disabled = diverted ? sw.primaryHazardIds : sw.divertedHazardIds;
      for (const id of disabled) active.delete(id);
    }
    if (frame !== undefined) {
      for (const wind of this.spec.windSpecs ?? []) {
        if (wind.encounterId !== encounterId) continue;
        const state = solveWindState(wind, frame);
        for (const id of state.disabledHazardIds) active.delete(id);
      }
    }
    return active;
  }

  /** 返回指定遭遇关联的布帘真身机关配置。 */
  getCurtainSpecs(encounterId: string): CampaignCurtainDecoySpec[] {
    return (this.spec.curtainSpecs ?? []).filter((c) => c.encounterId === encounterId);
  }

  /** 返回指定遭遇关联的风向机关配置。 */
  getWindSpecs(encounterId: string): CampaignWindSpec[] {
    return (this.spec.windSpecs ?? []).filter((w) => w.encounterId === encounterId);
  }

  /** 返回指定遭遇关联的三格封步机关配置。 */
  getGridSpecs(encounterId: string): CampaignGridStepSpec[] {
    return (this.spec.gridSpecs ?? []).filter((g) => g.encounterId === encounterId);
  }

  /** 返回指定遭遇关联的三潮改岸机关配置。 */
  getTideSpecs(encounterId: string): CampaignTideSpec[] {
    return (this.spec.tideSpecs ?? []).filter((t) => t.encounterId === encounterId);
  }

  /** 返回指定遭遇关联的追墨旧迹机关配置。 */
  getTrailSpecs(encounterId: string): CampaignTrailSpec[] {
    return (this.spec.trailSpecs ?? []).filter((t) => t.encounterId === encounterId);
  }

  /** 返回指定遭遇关联的折栈退板机关配置。 */
  getDropBoardSpecs(encounterId: string): CampaignDropBoardSpec[] {
    return (this.spec.dropBoardSpecs ?? []).filter((d) => d.encounterId === encounterId);
  }

  /** 是否配置了四阶段终战控制器。 */
  get finalBossEncounterId(): string | null {
    return this.spec.finalBossEncounterId ?? null;
  }

  get phase(): EncounterPhase { return this.currentPhase; }
  get activeEncounterId(): string | null { return this.currentEncounterId; }
  get deaths(): number { return this.deathCount; }
  get elapsedFrames(): number { return this.frames; }
  get chapterComplete(): boolean { return this.completed; }
  get activeCheckpoint(): { id: string; position: Vec2 } {
    return { id: this.activeCheckpointState.id, position: { ...this.activeCheckpointState.position } };
  }
  get committedFacts(): string[] { return [...this.committedFactSet]; }
  get resolvedEncounterIds(): string[] { return [...this.resolvedSet]; }
  get grantedRewardIds(): string[] { return [...this.rewardSet]; }
  get observedDialogues(): string[] { return [...this.observedDialogueIds]; }

  /** 返回当前仍然有效的全部实体碰撞（静态墙体 + 未开启的动态门障 + 活跃道岔阻挡）。 */
  activeCollisionBlocks(): AABB[] {
    const blocks = this.spec.graybox.chapter.map.collisions.map((b) => ({ ...b }));
    for (const gate of this.spec.gates) {
      if (!this.isGateOpen(gate.id)) blocks.push({ ...gate.bounds });
    }
    if (this.currentPhase === 'combat' && this.currentEncounterId) {
      for (const sw of this.spec.switches ?? []) {
        if (sw.encounterId !== this.currentEncounterId) continue;
        const diverted = this.switchStates.get(sw.id) ?? sw.initialDiverted;
        const barrier = diverted ? sw.divertedGateBounds : sw.primaryGateBounds;
        if (barrier) blocks.push({ ...barrier });
      }
    }
    return blocks;
  }

  /** 指定门障是否已由已提交事实开启。 */
  isGateOpen(gateId: string): boolean {
    const gate = this.spec.gates.find((g) => g.id === gateId);
    if (!gate) return false;
    return gate.openWhenFacts.every((fact) => this.committedFactSet.has(fact));
  }

  /** 获取门障状态清单供 HUD 与只读验收快照使用。 */
  gateStates(): { id: string; label: string; open: boolean; bounds: AABB; closedHint: string }[] {
    return this.spec.gates.map((gate) => ({
      id: gate.id,
      label: gate.label,
      open: this.isGateOpen(gate.id),
      bounds: { ...gate.bounds },
      closedHint: gate.closedHint,
    }));
  }

  /** 获取指定遭遇的战斗配置。 */
  getCombatSpec(encounterId: string): CampaignEncounterCombatSpec | undefined {
    return this.spec.combatSpecs.find((c) => c.encounterId === encounterId);
  }

  /** 获取指定遭遇定义。 */
  getEncounter(encounterId: string): CampaignEncounter | undefined {
    return this.spec.graybox.chapter.encounters.find((e) => e.id === encounterId);
  }

  /**
   * 检测玩家是否进入某个前置满足且尚未结算的遭遇触发区。
   * 已结算遭遇重进触发区返回 null，绝不重复激活或发奖。
   */
  checkTrigger(playerPos: Vec2): CampaignEncounter | null {
    if (this.currentPhase !== 'idle' || this.completed) return null;
    for (const encounter of this.spec.graybox.chapter.encounters) {
      if (this.resolvedSet.has(encounter.id)) continue;
      if (!encounter.prerequisiteFacts.every((f) => this.committedFactSet.has(f))) continue;
      if (!containsPoint(encounter.trigger, playerPos)) continue;
      this.currentEncounterId = encounter.id;
      this.currentPhase = 'intro';
      this.observedDialogueIds.add(encounter.dialogueId);
      return encounter;
    }
    return null;
  }

  /** 确认/跳过出场对白，进入实战。 */
  confirmIntro(): boolean {
    if (this.currentPhase !== 'intro' || !this.currentEncounterId) return false;
    this.currentPhase = 'combat';
    return true;
  }

  /**
   * 仅由 CombatSystem 的 ENEMY_KILLED 回调驱动。
   * 此处只切换到 outcome 演出态，不开门、不发奖励、不更新检查点。
   */
  onCombatEnemyDefeated(encounterId: string): boolean {
    if (this.currentPhase !== 'combat' || this.currentEncounterId !== encounterId) return false;
    if (this.resolvedSet.has(encounterId)) return false;
    this.currentPhase = 'outcome';
    return true;
  }

  /**
   * 战果对白/交械演出确认后原子提交：事实、已结算 ID、固定奖励、安全点。
   * 严格幂等：重复调用不会重复发奖或改写事实。
   */
  commitOutcome(): CommitOutcomeResult {
    const empty: CommitOutcomeResult = {
      committed: false, encounterId: null, addedFacts: [], rewardId: null, checkpointId: null,
    };
    if (this.currentPhase !== 'outcome' || !this.currentEncounterId) return empty;
    const encounter = this.getEncounter(this.currentEncounterId);
    if (!encounter || this.resolvedSet.has(encounter.id)) return empty;

    const outcome = this.spec.graybox.chapter.outcomes.find((o) => o.id === encounter.outcomeId);
    const addedFacts: string[] = [];
    for (const fact of outcome?.facts ?? []) {
      if (!this.committedFactSet.has(fact)) {
        this.committedFactSet.add(fact);
        addedFacts.push(fact);
      }
    }

    this.resolvedSet.add(encounter.id);
    let grantedReward: string | null = null;
    if (!this.rewardSet.has(encounter.rewardId)) {
      this.rewardSet.add(encounter.rewardId);
      grantedReward = encounter.rewardId;
    }

    const checkpoint = this.spec.graybox.chapter.checkpoints.find((c) => c.id === encounter.safeCheckpointId);
    if (checkpoint) {
      this.activeCheckpointState = { id: checkpoint.id, position: { ...checkpoint.position } };
    }

    const encounterId = encounter.id;
    this.currentEncounterId = null;
    this.currentPhase = 'idle';

    return {
      committed: true,
      encounterId,
      addedFacts,
      rewardId: grantedReward,
      checkpointId: checkpoint?.id ?? null,
    };
  }

  /** 记录玩家死亡并取消尚未提交的当前遭遇，不提交任何未完成战果或奖励。 */
  recordPlayerDeath(): void {
    if (this.completed) return;
    this.deathCount += 1;
    this.currentEncounterId = null;
    this.currentPhase = 'idle';
    this.resetSwitches();
  }

  /** 生成可序列化重试快照，仅包含已提交事实与安全点。 */
  retrySnapshot(): CampaignStoryRetrySnapshot {
    return {
      checkpointId: this.activeCheckpointState.id,
      checkpointPosition: { ...this.activeCheckpointState.position },
      committedFacts: [...this.committedFactSet],
      resolvedEncounterIds: [...this.resolvedSet],
      grantedRewardIds: [...this.rewardSet],
      deaths: this.deathCount,
      elapsedFrames: this.frames,
    };
  }

  /** 到达离山出口时校验是否满足全部主线战果；缺上游事实时返回提示。 */
  tryCompleteAtExit(playerPos: Vec2, exitRadius = DEFAULT_EXIT_RADIUS): ExitCompletionResult {
    const exit = this.spec.graybox.exit;
    if (Math.hypot(playerPos.x - exit.x, playerPos.y - exit.y) > exitRadius) {
      return { completed: false, missingFacts: [] };
    }
    const requiredFacts = this.spec.graybox.chapter.outcomes.flatMap((o) => o.facts);
    const missingFacts = requiredFacts.filter((f) => !this.committedFactSet.has(f));
    if (missingFacts.length > 0) {
      const nextEncounter = this.spec.graybox.chapter.encounters.find((e) => !this.resolvedSet.has(e.id));
      const label = nextEncounter ? (this.spec.graybox.labels[nextEncounter.id] ?? nextEncounter.id) : '主线遭遇';
      return {
        completed: false,
        missingFacts,
        hint: `尚缺主线证物，请先完成「${label}」后再赴下撤山道。`,
      };
    }
    this.completed = true;
    return { completed: true, missingFacts: [] };
  }

  /** 固定逻辑帧计时；暂停、对白演出与通关后冻结。 */
  stepFrame(paused: boolean): void {
    if (paused || this.completed || this.currentPhase === 'intro' || this.currentPhase === 'outcome') {
      return;
    }
    this.frames += 1;
  }

  /** 当前目标简述，供场景 HUD 与提示使用。 */
  currentObjectiveText(): string {
    if (this.completed) {
      return `章节收束 · 下一站：${this.spec.nextChapterHint.title}`;
    }
    const nextEncounter = this.spec.graybox.chapter.encounters.find((e) => !this.resolvedSet.has(e.id));
    if (!nextEncounter) {
      return '沿药圃南下至离山出口，护送阿禾与胡杏娘下山';
    }
    const loc = this.spec.graybox.labels[nextEncounter.locationId] ?? nextEncounter.locationId;
    const boss = this.spec.graybox.labels[nextEncounter.id] ?? nextEncounter.id;
    return `前往${loc} · 面对「${boss}」（已结算 ${this.resolvedSet.size}/${this.spec.graybox.chapter.encounters.length}）`;
  }
}
