import Phaser from 'phaser';
import { GAME_CONFIG } from '@/config/game-config';
import { TitleScene } from '@/scenes/title-scene';
import { ChapterSelectScene } from '@/scenes/chapter-select-scene';
import { PreloadScene } from '@/scenes/preload-scene';
import { BattleScene } from '@/scenes/battle-scene';
import { getGameSession } from '@/gameplay/level/game-session';

/**
 * 《无归》引擎入口 —— 构造 Phaser.Game 实例。
 *
 * 目标平台:**手机横屏 H5**(触控优先:虚拟摇杆 + 技能按钮),兼容桌面浏览器。
 * 标题与选章进入数据驱动战斗；触控与键鼠共享同一输入、动作和帧钟契约。
 *
 * - `Scale.FIT` 等比缩放 1280×720 设计空间到实际横屏,触控相对位置不变。
 * - `input.activePointers: 3` —— 多点触控(摇杆 + 两枚技能键可同时按)。
 */
const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO, // WebGL 优先,Canvas 回退(technical-preferences)
  parent: 'game',
  width: GAME_CONFIG.width,
  height: GAME_CONFIG.height,
  backgroundColor: GAME_CONFIG.backgroundColor,
  scale: {
    // 横屏 H5:等比 FIT + 居中,letterbox 留边不拉伸
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  input: {
    // 多点触控:摇杆 + 技能键并发(默认仅 1 触点)
    activePointers: 3,
  },
  render: {
    antialias: true,
    pixelArt: false,
  },
  // 场景顺序:标题/选章 → 加载+章节序幕 → 关卡战斗
  scene: [TitleScene, ChapterSelectScene, PreloadScene, BattleScene],
};

async function startGame(): Promise<void> {
  // 灰盒/竖切仅用于开发验收；生产构建裁掉导入，普通入口仍从标题开始。
  const params = new URLSearchParams(window.location.search);
  const storyScene = import.meta.env.DEV && (() => {
    const storyParam = params.get('campaignStory');
    return storyParam !== null && storyParam !== '' && storyParam !== '0';
  })()
    ? (await import('@/scenes/campaign-story-scene')).CampaignStoryScene : undefined;
  const tileLabScene = storyScene ? undefined : (import.meta.env.DEV && params.get('campaignTileLab') === '1'
    ? (await import('@/scenes/campaign-map-tile-lab-scene')).CampaignMapTileLabScene : undefined);
  const labScene = storyScene ?? tileLabScene ?? (import.meta.env.DEV && params.get('campaignLab') === '1'
    ? (await import('@/scenes/campaign-map-lab-scene')).CampaignMapLabScene : undefined);
  const game = new Phaser.Game(labScene
    ? { ...config, scene: [labScene, TitleScene, ChapterSelectScene, PreloadScene, BattleScene] }
    : config);

  // 只在开发构建中暴露只读观察器：浏览器验收仍使用真实键盘/触控，不修改战斗状态。
  if (import.meta.env.DEV) {
    const inspector = Object.freeze({
      snapshot: (): object => {
        const scene = game.scene.getScenes(true)[0];
        return {
          scene: scene?.sys.settings.key ?? 'Boot',
          ...(scene instanceof BattleScene || scene instanceof TitleScene || (labScene && scene instanceof labScene)
            ? scene.inspectionSnapshot() : {}),
          progress: getGameSession(game.registry).progress.getLevelStates().map(({ level, isUnlocked, isCompleted }) => ({ id: level.id, unlocked: isUnlocked, completed: isCompleted })),
        };
      },
    });
    Object.defineProperty(window, '__NO_RETURN__', { value: inspector, configurable: true });
  }
}

void startGame();
