import Phaser from 'phaser';
import { ANIMATION_CONFIG } from '@/config/animation-config';
import type { Vec2 } from '@/gameplay/collision/types';
import type { ChoreographyInput, ChoreographyPose } from './action-choreography';
import { directionRow, solveChoreography } from './action-choreography';

export type FighterTeam = 'player' | 'enemy';

/** 角色表现器输入。 */
export interface FighterRenderInput extends ChoreographyInput {
  position: Vec2;
  facing: Vec2;
  frozen?: boolean;
}

/** 角色表现器输出，供影子和特效与视觉根节点对齐。 */
export interface FighterRenderResult {
  pose: ChoreographyPose;
  x: number;
  y: number;
  facingAngle: number;
}

export interface FighterAvatarOptions {
  tint?: number | null;
  scale?: number;
}

/**
 * 4×4 方向动作表角色表现器。身体、武器和残影独立分层，所有姿态由逻辑帧快照确定。
 */
export class FighterAvatar {
  readonly container: Phaser.GameObjects.Container;
  private readonly body: Phaser.GameObjects.Sprite;
  private readonly weapon: Phaser.GameObjects.Image;
  private readonly afterimages: Phaser.GameObjects.Sprite[];
  private readonly baseTint: number | null;
  private alpha = 1;
  private weaponTextureKey: string;
  private lastResult: FighterRenderResult | null = null;

  constructor(
    scene: Phaser.Scene,
    bodyTextureKey: string,
    weaponTextureKey: string,
    team: FighterTeam,
    options?: FighterAvatarOptions,
  ) {
    const cfg = ANIMATION_CONFIG.avatar;
    scene.textures.get(bodyTextureKey).setFilter(Phaser.Textures.FilterMode.NEAREST);
    this.baseTint = options?.tint !== undefined ? options.tint : (team === 'enemy' ? 0xc8645b : null);
    this.weaponTextureKey = weaponTextureKey;
    this.afterimages = Array.from({ length: cfg.afterimageCount }, () => {
      const sprite = scene.add.sprite(0, 0, bodyTextureKey, 0)
        .setOrigin(0.5, cfg.feetYPx / cfg.frameSizePx)
        .setScale(cfg.displayScale)
        .setAlpha(0);
      if (this.baseTint !== null) sprite.setTint(this.baseTint);
      return sprite;
    });
    this.body = scene.add.sprite(0, 0, bodyTextureKey, 0)
      .setOrigin(0.5, cfg.feetYPx / cfg.frameSizePx)
      .setScale(cfg.displayScale);
    this.weapon = scene.add.image(0, -42, weaponTextureKey).setOrigin(0.18, 0.82);
    this.fitWeapon();
    if (this.baseTint !== null) this.body.setTint(this.baseTint);
    this.container = scene.add.container(0, 0, [...this.afterimages, this.body, this.weapon]);
    if (options?.scale !== undefined) this.container.setScale(options.scale);
  }

  /** 切换当前手持武器贴图并保持统一显示长度。 */
  setWeaponTexture(textureKey: string): void {
    if (textureKey === this.weaponTextureKey) return;
    this.weaponTextureKey = textureKey;
    this.weapon.setTexture(textureKey);
    this.fitWeapon();
  }

  /** 显示或隐藏手持武器。 */
  setWeaponVisible(visible: boolean): void {
    this.weapon.setVisible(visible);
  }

  /** 设置受击等临时颜色。 */
  setTint(color: number): void {
    this.body.setTint(color);
    this.weapon.setTint(color);
  }

  /** 清除临时颜色并恢复阵营色。 */
  clearTint(): void {
    if (this.baseTint === null) this.body.clearTint();
    else this.body.setTint(this.baseTint);
    this.weapon.clearTint();
  }

  /** 设置角色整体透明度。 */
  setAlpha(alpha: number): void {
    this.alpha = alpha;
    this.body.setAlpha(alpha);
    this.weapon.setAlpha(alpha);
  }

  /** 设置世界深度。 */
  setDepth(depth: number): void {
    this.container.setDepth(depth);
  }

  /** 供落地影计算的稳定视觉宽度。 */
  get displayWidth(): number {
    return ANIMATION_CONFIG.avatar.shadowWidthPx * Math.abs(this.container.scaleX);
  }

  /** 将权威动作快照渲染为身体方向帧、根节点编舞、武器枢轴和残影。 */
  render(input: FighterRenderInput): FighterRenderResult {
    if (input.frozen && this.lastResult !== null) return this.lastResult;

    const pose = solveChoreography(input);
    const facingLength = Math.hypot(input.facing.x, input.facing.y);
    const facing = facingLength > 1e-6
      ? { x: input.facing.x / facingLength, y: input.facing.y / facingLength }
      : { x: 1, y: 0 };
    const perpendicular = { x: -facing.y, y: facing.x };
    const x = input.position.x + facing.x * pose.forwardPx + perpendicular.x * pose.sidePx;
    const y = input.position.y + facing.y * pose.forwardPx + perpendicular.y * pose.sidePx;
    const facingAngle = Math.atan2(facing.y, facing.x);
    const frame = directionRow(facing) * 4 + pose.frameColumn;
    const turnSign = facing.x < 0 ? -1 : 1;
    const cfg = ANIMATION_CONFIG.avatar;

    this.container.setPosition(x, y);
    this.body.setFrame(frame).setPosition(0, pose.liftPx).setRotation(pose.bodyRotation * turnSign);
    this.body.setScale(cfg.displayScale * pose.scaleX, cfg.displayScale * pose.scaleY);

    const handX = facing.x * pose.weaponRadiusPx - facing.y * 8;
    const handY = facing.y * pose.weaponRadiusPx - 47;
    this.weapon.setPosition(handX, handY);
    this.weapon.setRotation(facingAngle + Math.PI / 4 + pose.weaponAngleOffset * turnSign);

    this.afterimages.forEach((ghost, index) => {
      if (pose.trailPx <= 0.5) {
        ghost.setAlpha(0);
        return;
      }
      const k = (index + 1) / this.afterimages.length;
      const distance = Math.min(pose.trailPx, cfg.afterimageSpacingPx * (index + 1));
      ghost.setFrame(frame)
        .setPosition(-facing.x * distance, pose.liftPx - facing.y * distance)
        .setRotation(pose.bodyRotation * turnSign)
        .setScale(cfg.displayScale * pose.scaleX, cfg.displayScale * pose.scaleY)
        .setAlpha(this.alpha * (0.28 - k * 0.06));
    });

    this.lastResult = { pose, x, y, facingAngle };
    return this.lastResult;
  }

  private fitWeapon(): void {
    const source = this.weapon.texture.getSourceImage() as HTMLImageElement;
    const longest = Math.max(source.naturalWidth || source.width || 1, source.naturalHeight || source.height || 1);
    this.weapon.setScale(ANIMATION_CONFIG.avatar.weaponLengthPx / longest);
  }
}
