import { CHAPTER_ONE_GRAYBOX } from './chapter-one-graybox';
import { BASIC_ENEMY_CONFIG } from './enemy-config';
import type { CampaignStorySliceSpec } from '@/gameplay/level/campaign-encounter-runtime';

/**
 * 《血夜》四 Boss 2D 竖切配置（Track B）。
 * 绑定独立灰盒地图 `blood-night-graybox-v1`，不代表 M04 正式 32 瓦片地图已完成。
 * 四场 Boss 均按零心诀基础操作可通关设计，并保留清晰前摇、后摇与安全避让带。
 */
export const CHAPTER_ONE_STORY_SLICE: CampaignStorySliceSpec = {
  graybox: CHAPTER_ONE_GRAYBOX,
  gates: [
    {
      id: 'drainage-gate',
      label: '排水沟石闩',
      bounds: { x: 5450, y: 6020, width: 60, height: 360 },
      openWhenFacts: ['drainage-open'],
      closedHint: '排水沟尚未开闩，须先过山门「罗回」一关。',
    },
    {
      id: 'temple-side-gate',
      label: '正殿侧门',
      bounds: { x: 3926, y: 2290, width: 340, height: 60 },
      openWhenFacts: ['temple-side-key'],
      closedHint: '正殿门锁紧闭，须先赴钟楼敲响第三声取铜钥。',
    },
  ],
  combatSpecs: [
    {
      encounterId: 'luo-hui',
      weaponId: 'long_saber',
      enemyConfig: {
        ...BASIC_ENEMY_CONFIG,
        type: 'mini-boss',
        weaponId: 'long_saber',
        canDefend: false,
        canParry: false,
        attacks: [
          { id: 'gate-leaf-intercept', telegraphFrames: 40, activeFrames: 4, recoveryFrames: 60 },
        ],
        attackCooldownFrames: 54,
        moveSpeed: 155,
        weaponAttackRange: 66,
        weaponAttackArcDegrees: 112,
        attackBuffer: 18,
        alertRadius: 480,
        chaseRadius: 380,
        alertPauseFrames: 18,
      },
      // 山门门扇横扫危险带，两侧石柱后留有充足安全位，且远离罗回出生点 (4096, 6200)。
      hazardSpecs: [
        {
          id: 9101,
          label: '门扇截位',
          bounds: { x: 3940, y: 6360, width: 312, height: 110 },
          dormantFrames: 120,
          warningFrames: 54,
          activeFrames: 24,
        },
      ],
      disarmText: '罗回撤开横门之刀，拔闩放开排水沟。阿禾拎起药囊，扶着伤者往东面避难药圃转移；地上遗落一片缺角封条。',
      arenaBounds: { x: 3420, y: 5800, width: 1360, height: 960 },
    },
    {
      encounterId: 'duan-su',
      weaponId: 'short_knife',
      enemyConfig: {
        ...BASIC_ENEMY_CONFIG,
        type: 'mini-boss',
        weaponId: 'short_knife',
        canDefend: true,
        canParry: false,
        attacks: [
          { id: 'ash-covered-feint', telegraphFrames: 30, activeFrames: 12, recoveryFrames: 48 },
        ],
        defendReactionFrames: 16,
        defendDurationFrames: 18,
        defendCooldownFrames: 96,
        attackCooldownFrames: 50,
        moveSpeed: 195,
        weaponAttackRange: 54,
        weaponAttackArcDegrees: 88,
        attackBuffer: 18,
        alertRadius: 460,
        chaseRadius: 360,
      },
      // 藏经楼两道交错炭灰带，东西两侧走廊常通，出生点 (2200, 4000) 在两带之外。
      hazardSpecs: [
        {
          id: 9201,
          label: '炭灰西带',
          bounds: { x: 1680, y: 4200, width: 420, height: 90 },
          dormantFrames: 100,
          warningFrames: 48,
          activeFrames: 30,
        },
        {
          id: 9202,
          label: '炭灰东带',
          bounds: { x: 2300, y: 3760, width: 420, height: 90 },
          dormantFrames: 140,
          warningFrames: 48,
          activeFrames: 30,
        },
      ],
      disarmText: '段素收起短刀，交出提前标明胡杏娘死期的半张丧报，并在页角签下自己名字——孤城回执编号与门上封条同号。',
      arenaBounds: { x: 1320, y: 3480, width: 1660, height: 1300 },
    },
    {
      encounterId: 'a-que',
      weaponId: 'heavy_saber',
      enemyConfig: {
        ...BASIC_ENEMY_CONFIG,
        type: 'mini-boss',
        weaponId: 'heavy_saber',
        canDefend: false,
        canParry: false,
        attacks: [
          { id: 'three-swing-hammer', telegraphFrames: 54, activeFrames: 18, recoveryFrames: 36 },
        ],
        attackCooldownFrames: 58,
        moveSpeed: 145,
        weaponAttackRange: 74,
        weaponAttackArcDegrees: 118,
        attackBuffer: 20,
        alertRadius: 480,
        chaseRadius: 360,
      },
      // 钟楼三摆扫掠带：两高位 + 一低位，错开周期并保留东西两侧永久安全走廊（x < 5700 / x > 6500）。
      hazardSpecs: [
        {
          id: 9301,
          label: '高位第一摆',
          bounds: { x: 5700, y: 3260, width: 800, height: 80 },
          dormantFrames: 90,
          warningFrames: 45,
          activeFrames: 24,
        },
        {
          id: 9302,
          label: '高位回摆',
          bounds: { x: 5700, y: 3660, width: 800, height: 80 },
          dormantFrames: 135,
          warningFrames: 45,
          activeFrames: 24,
        },
        {
          id: 9303,
          label: '低位末摆',
          bounds: { x: 5700, y: 3980, width: 800, height: 90 },
          dormantFrames: 180,
          warningFrames: 48,
          activeFrames: 28,
        },
      ],
      disarmText: '末摆退净，横木卡住钟槌。阿阙借力敲响第三声沉钟，山下援声应起；他解下正殿侧门铜钥抛向阶前。',
      arenaBounds: { x: 5420, y: 2980, width: 1360, height: 1300 },
    },
    {
      encounterId: 'shen-ji-ming',
      weaponId: 'long_saber',
      enemyConfig: {
        ...BASIC_ENEMY_CONFIG,
        type: 'boss',
        weaponId: 'long_saber',
        canDefend: true,
        canParry: true,
        // 二锋回身：第一刀平推（短收招），第二刀回身斜斩（明显空档可供决胜）。
        attacks: [
          { id: 'two-edge-thrust', telegraphFrames: 24, activeFrames: 6, recoveryFrames: 18 },
          { id: 'two-edge-turnback', telegraphFrames: 34, activeFrames: 8, recoveryFrames: 46 },
        ],
        chainAttacks: true,
        defendReactionFrames: 12,
        enemyParryWindow: 6,
        defendDurationFrames: 20,
        defendCooldownFrames: 72,
        attackCooldownFrames: 44,
        moveSpeed: 190,
        weaponAttackRange: 78,
        weaponAttackArcDegrees: 124,
        attackBuffer: 22,
        alertRadius: 560,
        chaseRadius: 430,
        alertPauseFrames: 14,
      },
      // 正殿决战专注双拍读招与格挡/弹反，不叠加杂乱陷阱。
      hazardSpecs: [],
      disarmText: '沈既明第二刀收势松柄，交出刀锋，只将旧鞘留下。鞘衬夹层藏着封山令与孤城回执——下山前须先回药圃会合阿禾与胡杏娘。',
      arenaBounds: { x: 3180, y: 780, width: 1840, height: 1490 },
    },
  ],
  nextChapterHint: {
    chapterId: 'lone-city',
    title: '孤城',
    reason: '半张丧报与鞘衬封山令回执同号，前往孤城找铁匠梁九核对另一份回执。',
  },
};
