import Phaser from 'phaser';
import type { LevelConfig } from '@/gameplay/level/types';
import type { HazardView } from '@/gameplay/environment/hazard-field';
import { CHAPTER_SECRETS } from '@/config/chapter-secret-config';

const FONT = '"STKaiti", "KaiTi", "SimSun", serif';

/** 首章舞台：可走的空地、实体断墙、歇脚点与竹刺共用配置坐标。 */
export class ChapterStage {
  readonly objects: Phaser.GameObjects.GameObject[] = [];
  private readonly hazardGfx: Phaser.GameObjects.Graphics;
  private readonly checkpointGfx: Phaser.GameObjects.Graphics;
  private readonly hazardLabels = new Map<number, Phaser.GameObjects.Text>();
  private readonly secretLabels = new Map<string, Phaser.GameObjects.Text>();
  private readonly buildingLabels = new Map<string, Phaser.GameObjects.Text>();

  constructor(scene: Phaser.Scene, private readonly level: LevelConfig) {
    this.hazardGfx = scene.add.graphics().setDepth(2.4);
    this.checkpointGfx = scene.add.graphics().setDepth(1.8);
    this.objects.push(this.hazardGfx, this.checkpointGfx);
    if (level.layout) {
      const stone = scene.add.graphics().setDepth(1.5);
      // 路面直接来自路线配置；斜铺石块引导折返，画面坐标与真实遭遇一致。
      for (const section of level.sections ?? []) {
        for (let i = 1; i < section.trail.length; i++) {
          const from = section.trail[i - 1], to = section.trail[i];
          const distance = Math.hypot(to.x - from.x, to.y - from.y);
          stone.lineStyle(90, 0xd6ccad, 0.2).lineBetween(from.x, from.y, to.x, to.y);
          for (let d = 0; d < distance; d += 90) {
            const t = d / distance;
            stone.fillStyle(0xe4dcc6, 0.3).fillRect(from.x + (to.x - from.x) * t - 26, from.y + (to.y - from.y) * t, 52, 8);
          }
        }
      }
      for (const route of level.layout.routes ?? []) {
        for (let i = 1; i < route.length; i++) {
          const from = route[i - 1], to = route[i];
          const distance = Math.hypot(to.x - from.x, to.y - from.y);
          stone.lineStyle(140, 0xd6ccad, 0.16).lineBetween(from.x, from.y, to.x, to.y);
          for (let d = 0; d < distance; d += 120) {
            const t = d / distance;
            stone.fillStyle(0xe4dcc6, 0.24).fillRect(from.x + (to.x - from.x) * t - 26, from.y + (to.y - from.y) * t - 14, 52, 6);
          }
        }
      }
      for (const wall of level.layout.obstacles) {
        stone.fillStyle(0x252a2b, 0.7).fillRect(wall.x, wall.y, wall.width, wall.height);
        stone.lineStyle(5, 0x777c74, 0.75).strokeRect(wall.x + 3, wall.y + 3, wall.width - 6, wall.height - 6);
        for (let x = wall.x + 26; x < wall.x + wall.width; x += 65) {
          stone.lineStyle(2, 0x121a20, 0.4).lineBetween(x, wall.y + 8, x - 12, wall.y + Math.min(wall.height - 8, 45));
        }
      }
      for (const building of level.layout.buildings) {
        const { x, y, width, height } = building.footprint;
        for (let i = 1; i < building.approach.length; i++) {
          const from = building.approach[i - 1], to = building.approach[i];
          stone.lineStyle(68, 0xd6ccad, 0.15).lineBetween(from.x, from.y, to.x, to.y);
          const length = Math.hypot(to.x - from.x, to.y - from.y);
          for (let d = 0; d < length; d += 100) {
            stone.fillStyle(0xe4dcc6, 0.33).fillRect(from.x + (to.x - from.x) * d / length - 15, from.y + (to.y - from.y) * d / length - 3, 30, 6);
          }
        }
        const structure = scene.add.graphics().setDepth(2.2);
        const base = building.type === 'garden' ? 0x445343 : building.type === 'tower' ? 0x493b31 : 0x50443a;
        structure.fillStyle(0x151719, 0.2).fillEllipse(x + width / 2, y + height + 14, width + 70, 48);
        structure.fillStyle(base, 0.95).fillRect(x + 4, y + 12, width - 8, height - 16);
        structure.fillStyle(0x82745c, 0.94).fillRect(x, y, width, 76);
        structure.fillStyle(0xb3986d, 0.82).fillRect(x + 18, y + 16, width - 36, 13);
        // 开顶俯视：看得见家具与院内空地，角色进门后不被屋顶遮住。
        for (let tx = x + 95; tx < x + width - 70; tx += 90) {
          structure.lineStyle(1, 0xc5b18c, 0.12).lineBetween(tx, y + 100, tx, y + height - 92);
        }
        if (building.type === 'garden') {
          for (let row = 0; row < 3; row++) for (let col = 0; col < 3; col++) {
            structure.fillStyle(0x283f2e, 0.85).fillEllipse(x + 180 + col * 240, y + 190 + row * 120, 135, 58);
            structure.lineStyle(3, 0x98a078, 0.8).lineBetween(x + 180 + col * 240, y + 190 + row * 120, x + 190 + col * 240, y + 160 + row * 120);
          }
        } else {
          structure.fillStyle(0x30271e).fillRect(x + 115, y + 135, 155, 70).fillRect(x + width - 255, y + 135, 140, 70);
          structure.fillStyle(0xc5af82).fillRect(x + 130, y + 143, 48, 34).fillRect(x + width - 235, y + 148, 75, 27);
          if (building.type === 'tower') structure.lineStyle(8, 0x8b7457, 0.8).strokeRect(x + 98, y + 105, width - 196, 130);
          if (building.type === 'shrine') structure.fillStyle(0xa43b28).fillCircle(x + width / 2, y + 170, 22);
        }
        structure.fillStyle(0x27211b, 0.96).fillRect(building.entrance.x - 72, y + height - 68, 144, 68);
        structure.lineStyle(8, 0x302820, 0.96)
          .lineBetween(x, y + 75, x, y + height)
          .lineBetween(x + width, y + 75, x + width, y + height)
          .lineBetween(x, y + height, building.entrance.x - 95, y + height)
          .lineBetween(building.entrance.x + 95, y + height, x + width, y + height);
        structure.fillStyle(0xede2c7, 0.94).fillRoundedRect(building.entrance.x - 137, y + 27, 274, 46, 5);
        structure.lineStyle(2, 0x765637, 0.9).strokeRoundedRect(building.entrance.x - 137, y + 27, 274, 46, 5);
        const plaque = scene.add.text(building.entrance.x, y + 34, building.name, {
          fontFamily: FONT, fontSize: '23px', color: '#35281D', align: 'center',
        }).setOrigin(0.5, 0).setDepth(2.4);
        const storyLabel = scene.add.text(building.entrance.x, y + height + 55, `门内线索 · ${building.name}`, {
          fontFamily: FONT, fontSize: '20px', color: '#E7DFCC', backgroundColor: '#252A2B', padding: { x: 9, y: 5 },
        }).setOrigin(0.5).setDepth(4).setVisible(false);
        this.buildingLabels.set(building.id, storyLabel);
        this.objects.push(structure, plaque, storyLabel);
        if (scene.textures.exists('env_lamp')) for (const offset of [-135, 135]) {
          this.objects.push(scene.add.image(building.entrance.x + offset, y + height - 20, 'env_lamp').setOrigin(0.5, 1).setDisplaySize(65, 80).setDepth(4));
        }
      }
      this.objects.push(stone);
      const label = (x: number, y: number, text: string): void => {
        this.objects.push(scene.add.text(x, y, text, { fontFamily: FONT, fontSize: '24px', color: '#E7DFCC', stroke: '#252A2B', strokeThickness: 4 }).setOrigin(0.5).setDepth(2));
      };
      for (const [index, section] of (level.sections ?? []).entries()) {
        label(section.bounds.x + 1800, 165, `${index + 1} / 6　天岳门 · ${section.title}`);
        label(section.bounds.x + 1840, 4240, section.subtitle);
        if (index < 5) label(section.bounds.x + 3480, 4130, '→ 山道向前');
      }
      for (const point of level.checkpoints ?? []) label(point.position.x + 60, point.position.y + 70, `歇脚 · ${point.label}`);
      // 灯笼仅为地标，置于实体边缘，不伪装成可穿行的墙。
      if (scene.textures.exists('env_lamp')) {
        for (const section of level.sections ?? []) {
          for (const [x, y] of [[section.bounds.x + 340, 4210], [section.bounds.x + 3440, 430]]) {
            this.objects.push(scene.add.image(x, y, 'env_lamp').setOrigin(0.5, 1).setDisplaySize(100, 120).setDepth(4));
          }
        }
      }
    }
    if (level.cardDrafts) for (const secret of CHAPTER_SECRETS) {
      const { x, y } = secret.position;
      const art = scene.add.graphics().setDepth(3);
      art.fillStyle(0xe4c18a, 0.13).fillEllipse(x, y + 6, 102, 36);
      if (secret.id === 'old-bell') {
        art.lineStyle(6, 0x403325).lineBetween(x - 36, y, x - 36, y - 70).lineBetween(x + 36, y, x + 36, y - 70).lineBetween(x - 43, y - 70, x + 43, y - 70);
        art.fillStyle(0x998158).fillEllipse(x, y - 38, 42, 56);
        art.fillStyle(0x473b29).fillEllipse(x, y - 10, 51, 11);
      } else if (secret.id === 'bamboo-cat') {
        art.fillStyle(0xb3a58b).fillEllipse(x, y - 12, 44, 26).fillCircle(x + 17, y - 29, 14);
        art.fillTriangle(x + 6, y - 37, x + 9, y - 53, x + 18, y - 38).fillTriangle(x + 22, y - 37, x + 29, y - 52, x + 30, y - 32);
        art.lineStyle(6, 0xb3a58b).lineBetween(x - 17, y - 12, x - 39, y - 28);
        art.fillStyle(0x27322c).fillCircle(x + 18, y - 30, 2);
      } else {
        if (scene.textures.exists('env_lamp')) this.objects.push(scene.add.image(x + 48, y - 12, 'env_lamp').setOrigin(0.5, 1).setDisplaySize(82, 100).setDepth(3));
        art.fillStyle(0x4b3c2e).fillRect(x - 28, y - 16, 56, 26);
        art.fillStyle(0xf0e1bd).fillRect(x - 22, y - 36, 42, 27);
        art.lineStyle(2, 0x9b3528).lineBetween(x - 22, y - 36, x, y - 19).lineBetween(x, y - 19, x + 20, y - 36);
      }
      const text = scene.add.text(x, y + 35, `${secret.glyph} · ?`, { fontFamily: FONT, fontSize: '21px', color: '#E7DFCC', stroke: '#252A2B', strokeThickness: 4 }).setOrigin(0.5).setDepth(4);
      this.secretLabels.set(secret.id, text); this.objects.push(art, text);
    }
    for (const hazard of level.hazards ?? []) {
      const text = scene.add.text(hazard.bounds.x + hazard.bounds.width / 2, hazard.bounds.y - 19, '', {
        fontFamily: FONT, fontSize: '19px', color: '#E7DFCC', backgroundColor: '#252A2B', padding: { x: 7, y: 4 },
      }).setOrigin(0.5).setDepth(3);
      this.hazardLabels.set(hazard.id, text);
      this.objects.push(text);
    }
  }

  /** 只读取机关状态；色彩、形状和文字同步，不依赖红绿色辨识。 */
  render(hazards: readonly HazardView[], checkpointId: string, discovered: readonly string[] = [], player?: { x: number; y: number }): string | null {
    let nearbyBuilding: string | null = null;
    for (const building of this.level.layout?.buildings ?? []) {
      const inside = !!player && this.buildingAt(player) === building.id;
      this.buildingLabels.get(building.id)?.setVisible(inside);
      if (inside) nearbyBuilding = building.id;
    }
    for (const secret of CHAPTER_SECRETS) this.secretLabels.get(secret.id)?.setText(discovered.includes(secret.id) ? `${secret.glyph} · 已拾遗` : `${secret.glyph} · ?`);
    const g = this.hazardGfx;
    g.clear();
    for (const hazard of hazards) {
      const { x, y, width, height } = hazard.bounds;
      const active = hazard.phase === 'active';
      const warning = hazard.phase === 'warning';
      const color = active ? 0xe7dfcc : warning ? 0xc44a31 : 0x777d71;
      g.fillStyle(active ? 0x431b17 : 0x1d272a, warning ? 0.5 : 0.65).fillRect(x, y, width, height);
      g.lineStyle(warning ? 4 : 2, color, 0.9).strokeRect(x, y, width, height);
      if (warning) g.fillStyle(0xc44a31, 0.6).fillRect(x, y + height - 6, width * hazard.progress, 6);
      for (let px = x + 15; px < x + width; px += 27) {
        for (let py = y + 25; py < y + height; py += 32) {
          if (active) {
            g.fillStyle(0xe7dfcc, 0.95).fillTriangle(px - 6, py + 9, px, py - 18, px + 6, py + 9);
            g.lineStyle(2, 0x7f201b, 0.9).lineBetween(px, py - 16, px, py + 5);
          } else g.lineStyle(2, color, 0.75).lineBetween(px - 5, py, px + 5, py);
        }
      }
      this.hazardLabels.get(hazard.id)?.setText(`${hazard.label} · ${active ? '刺出！' : warning ? '即将刺出' : '已收回'}`);
    }
    const checkpoints = this.checkpointGfx;
    checkpoints.clear();
    for (const point of this.level.checkpoints ?? []) {
      const active = point.id === checkpointId;
      checkpoints.lineStyle(active ? 3 : 1, active ? 0xc2d7c6 : 0x767d73, 0.8)
        .strokeEllipse(point.position.x, point.position.y, 90, 38);
    }
    return nearbyBuilding;
  }

  buildingStory(id: string | null): string | null {
    return this.level.layout?.buildings.find((building) => building.id === id)?.story ?? null;
  }

  buildingAt(player: { x: number; y: number }): string | null {
    const building = this.level.layout?.buildings.find(({ footprint: { x, y, width, height } }) =>
      player.x >= x + 75 && player.x <= x + width - 75 && player.y >= y + 78 && player.y <= y + height + 90);
    return building?.id ?? null;
  }
}
