import type { AABB, Vec2 } from '@/gameplay/collision/types';
import { aabbOverlap } from '@/gameplay/collision/overlap';
import type { EnemyConfig } from '@/gameplay/ai/types';
import type { HazardSpec } from '@/gameplay/environment/hazard-field';
import type { CampaignEncounter, CampaignValidationIssue } from './campaign-contract';
import { validateGrayboxSpec, type CampaignGrayboxSpec } from './campaign-graybox';
import type { LevelWeaponId } from './types';

/** 受剧情事实控制的动态门障；在所需事实提交前作为真实实体碰撞阻挡。 */
export interface CampaignGateSpec {
  id: string;
  label: string;
  bounds: AABB;
  openWhenFacts: string[];
  closedHint: string;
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

/** 独立于旧版 24 场首章的新十关竖切配置。 */
export interface CampaignStorySliceSpec {
  graybox: CampaignGrayboxSpec;
  gates: CampaignGateSpec[];
  combatSpecs: CampaignEncounterCombatSpec[];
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

  /** 返回当前仍然有效的全部实体碰撞（静态墙体 + 未开启的动态门障）。 */
  activeCollisionBlocks(): AABB[] {
    const blocks = this.spec.graybox.chapter.map.collisions.map((b) => ({ ...b }));
    for (const gate of this.spec.gates) {
      if (!this.isGateOpen(gate.id)) blocks.push({ ...gate.bounds });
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
