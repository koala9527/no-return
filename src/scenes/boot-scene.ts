import Phaser from 'phaser';
import { GAME_CONFIG } from '@/config/game-config';

/**
 * BootScene —— 引擎脚手架的占位启动场景。
 *
 * 目的:证明「启动 → 场景生命周期 → 相机 → 文本渲染」整条管线正常。
 * 不含 gameplay。首个真实场景(BattleScene 等)待 gameplay 系统解阻塞后新增。
 *
 * 占位文本用系统字体(serif / monospace);正式版改用 art-bible 指定的
 * 楷体 BitmapText(待字体资源与授权到位)。
 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: 'BootScene' });
  }

  create(): void {
    const { width, height } = GAME_CONFIG;
    const cx = width / 2;

    // 主标题
    this.add
      .text(cx, height / 2 - 40, '《无归》', {
        fontFamily: 'serif',
        fontSize: '72px',
        color: '#E7DFCC', // 宣纸 — art-bible
      })
      .setOrigin(0.5);

    // 副标
    this.add
      .text(cx, height / 2 + 40, '刀出无归,人去无还', {
        fontFamily: 'serif',
        fontSize: '24px',
        color: '#6E655A', // 淡墨 — art-bible
      })
      .setOrigin(0.5);

    // 引擎确认行(左下角 —— art-bible 钤印签名位)
    this.add.text(24, height - 32, `Phaser ${Phaser.VERSION} · 引擎 bootstrap`, {
      fontFamily: 'monospace',
      fontSize: '14px',
      color: '#9E6B3C', // 赭 — art-bible
    });
  }
}
