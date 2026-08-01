import Phaser from 'phaser';
import type { RigPartName, RigSetId, RigSpec } from '@/config/rig-config';
import { RIG_DRAW_ORDER, RIG_HIERARCHY, RIG_SPECS } from '@/config/rig-config';
import type { Pose } from './pose-solver';

/**
 * CharacterRig —— 纸偶渲染器(Phaser 侧;姿态数值由 {@link Pose} 给,本类不做动画决策)。
 *
 * 把一张静帧立绘用 `setCrop` 切成部件精灵,各自 `setOrigin` 到关节处,再按
 * {@link RIG_HIERARCHY} 逐级累加父级变换 —— 躯干一倾,头和持刀手自动跟随。
 *
 * 为什么不用 `anims.play()`:自动推进会与判定帧漂移(ADR-001)。这里每个逻辑帧由
 * 场景显式调用 {@link apply},角度是权威帧计数的纯函数,冻结时姿态自动定格。
 *
 * 所有部件放进一个 `Container`,场景只需摆容器位置/深度/翻转。
 */
export class CharacterRig {
  readonly container: Phaser.GameObjects.Container;
  private readonly parts = new Map<RigPartName, Phaser.GameObjects.Image>();
  private readonly spec: RigSpec;
  /** 世界缩放(整体);翻转由 container.scaleX 的符号承担。 */
  private baseScale = 1;
  private facingSign = 1;

  /**
   * @param scene 宿主场景
   * @param setId 骨架集(`wugui` / `grunt`)
   * @param textureKey 静帧立绘纹理 key(如 `char_wugui_armed`)
   */
  constructor(scene: Phaser.Scene, setId: RigSetId, textureKey: string) {
    this.spec = RIG_SPECS[setId];
    this.container = scene.add.container(0, 0);

    for (const name of RIG_DRAW_ORDER) {
      const part = this.spec.parts[name];
      const img = scene.add.image(0, 0, textureKey);
      // 关节对齐:origin 用**归一化的关节坐标相对裁剪矩形**,于是旋转绕关节发生。
      img.setOrigin(
        (part.pivot.x - part.crop.x) / part.crop.w,
        (part.pivot.y - part.crop.y) / part.crop.h,
      );
      img.setCrop(part.crop.x, part.crop.y, part.crop.w, part.crop.h);
      this.parts.set(name, img);
      this.container.add(img);
    }
  }

  /** 整体缩放(角色显示高度 / 源图高度)。 */
  setBaseScale(scale: number): void {
    this.baseScale = scale;
  }

  /** 朝向翻转:sign<0 时整体镜像(部件的相对关系自动跟着镜像)。 */
  setFacingSign(sign: number): void {
    this.facingSign = sign < 0 ? -1 : 1;
  }

  /**
   * 应用一帧姿态。
   *
   * @param pose 各部件角度/位移增量(源图像素尺度)
   * @param worldX 角色逻辑 x(世界)
   * @param worldY 角色**脚底**逻辑 y(世界)
   * @param extraOffsetY 额外整体垂直偏移(击退/bob 等,世界 px)
   */
  apply(pose: Pose, worldX: number, worldY: number, extraOffsetY = 0): void {
    const s = this.baseScale;
    this.container.setPosition(worldX, worldY + extraOffsetY);
    this.container.setScale(this.facingSign * s, s);

    // 逐部件:累加父链的旋转与位移(父在前 —— RIG_DRAW_ORDER 未必是拓扑序,故显式查父)
    for (const name of RIG_DRAW_ORDER) {
      const img = this.parts.get(name);
      if (img === undefined) {
        continue;
      }
      const part = this.spec.parts[name];
      let rot = 0;
      let dx = 0;
      let dy = 0;
      let scl = 1;

      let cursor: RigPartName | null = name;
      let guard = 0;
      while (cursor !== null && guard < 8) {
        const pp = pose[cursor];
        rot += pp.rotation;
        dx += pp.offsetX;
        dy += pp.offsetY;
        scl *= pp.scale;
        cursor = RIG_HIERARCHY[cursor];
        guard += 1;
      }

      // 关节位置相对根锚点(源图像素)→ 容器局部坐标
      img.setPosition(part.pivot.x - this.spec.root.x + dx, part.pivot.y - this.spec.root.y + dy);
      img.setRotation(rot);
      img.setScale(scl);
    }
  }

  /** 整体染色(命中白闪 / 死亡褪色)。 */
  setTint(color: number): void {
    for (const img of this.parts.values()) {
      img.setTint(color);
    }
  }

  clearTint(): void {
    for (const img of this.parts.values()) {
      img.clearTint();
    }
  }

  setAlpha(alpha: number): void {
    for (const img of this.parts.values()) {
      img.setAlpha(alpha);
    }
  }

  /** 武器部件显隐(空手时藏刀)。 */
  setWeaponVisible(visible: boolean): void {
    this.parts.get('weapon')?.setVisible(visible);
  }

  setDepth(depth: number): void {
    this.container.setDepth(depth);
  }

  setVisible(visible: boolean): void {
    this.container.setVisible(visible);
  }

  /** 影子/贴花需要的当前显示宽度(px,世界尺度)。 */
  get displayWidth(): number {
    return this.spec.parts.torso.crop.w * this.baseScale;
  }

  /** 部件精灵(供相机 ignore 列表使用)。 */
  getGameObjects(): Phaser.GameObjects.GameObject[] {
    return [this.container];
  }

  destroy(): void {
    this.container.destroy(true);
    this.parts.clear();
  }
}
