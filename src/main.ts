import Phaser from 'phaser';
import { GAME_CONFIG } from '@/config/game-config';
import { TitleScene } from '@/scenes/title-scene';
import { PreloadScene } from '@/scenes/preload-scene';
import { BattleScene } from '@/scenes/battle-scene';

/**
 * 《无归》引擎入口 —— 构造 Phaser.Game 实例。
 *
 * 目标平台:**手机横屏 H5**(触控优先:虚拟摇杆 + 技能按钮),兼容桌面浏览器。
 * 引导直入 BattleScene(可玩触控 stub);战斗/武器/敌AI 等 gameplay 待 Core 层。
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
  // 场景顺序:TitleScene(标题)→ PreloadScene(加载+故事序幕)→ BattleScene(游戏)
  scene: [TitleScene, PreloadScene, BattleScene],
};

new Phaser.Game(config);
