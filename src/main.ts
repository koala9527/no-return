import Phaser from 'phaser';
import { GAME_CONFIG } from '@/config/game-config';
import { BootScene } from '@/scenes/boot-scene';

/**
 * 《无归》引擎入口 —— 构造 Phaser.Game 实例。
 *
 * 仅做引擎 bootstrap:WebGL / Canvas 自适应、场景注册、缩放策略。
 * 不含任何 gameplay 逻辑 —— 战斗 / 武器 / 输入等系统被 GDD 评审阻塞,
 * 待架构 ADR(Frame-Clock、事件总线等)落定后再实现。
 */
const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO, // WebGL 优先,Canvas 回退(technical-preferences)
  parent: 'game',
  width: GAME_CONFIG.width,
  height: GAME_CONFIG.height,
  backgroundColor: GAME_CONFIG.backgroundColor,
  scale: {
    // FIT + 居中为占位策略;最终 Scale 模式由相机 ADR 裁定
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  render: {
    antialias: true,
    pixelArt: false,
  },
  scene: [BootScene],
};

new Phaser.Game(config);
