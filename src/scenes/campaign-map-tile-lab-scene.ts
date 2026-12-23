import Phaser from 'phaser';
import { ANIMATION_CONFIG } from '@/config/animation-config';
import { GAME_CONFIG } from '@/config/game-config';
import { directionRow } from '@/gameplay/animation/action-choreography';
import {
  compareOcclusionDepth,
  extractTileOcclusion,
  type OcclusionColourTile,
  type OcclusionGroup,
  type OcclusionMap,
  type OcclusionMaskTile,
  type TileOcclusionFragment,
} from '@/gameplay/level/campaign-occlusion';
import type { Vec2 } from '@/gameplay/collision/types';

const PAPER = 0xe7dfcc;
const INK = 0x1b1712;
const OCHRE = 0x9e6b3c;
const FONT = '"STKaiti", "KaiTi", "SimSun", serif';
const GRID = 4;
const LAYOUT_TO_TEXTURE_SCALE = 4;
const CANDIDATE_ROOT = '/design/validation/ink-maps-2026-11-20/candidates-2026-11-21/chapter-one-4096-tiles';
const LAYOUT_URL = '/design/validation/ink-maps-2026-11-20/chapter-one-layout.json';
const PLAYER_TEXTURE = 'fighter_directional';

function insidePolygon(polygon: readonly (readonly [number, number])[], x: number, y: number): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i], [xj, yj] = polygon[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function distanceToSegment(x: number, y: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax, dy = by - ay;
  const lengthSquared = dx * dx + dy * dy;
  const t = lengthSquared === 0 ? 0 : Phaser.Math.Clamp(((x - ax) * dx + (y - ay) * dy) / lengthSquared, 0, 1);
  return Math.hypot(x - (ax + t * dx), y - (ay + t * dy));
}

interface TileRecord {
  readonly row: number;
  readonly col: number;
  readonly worldBounds: Bounds;
  readonly colour: { readonly file: string };
  readonly mask: { readonly file: string };
}

interface Bounds {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

interface CandidateManifest {
  readonly schemaVersion: number;
  readonly chapterId: string;
  readonly mapId: string;
  readonly width: number;
  readonly height: number;
  readonly rows: number;
  readonly columns: number;
  readonly tileWidth: number;
  readonly tileHeight: number;
  readonly worldBounds: Bounds;
  readonly metadata: { readonly notFinal: boolean; readonly maskMethod: string; readonly userApproval: string };
  readonly tiles: readonly TileRecord[];
}

interface CandidateLayout {
  readonly chapterId: string;
  readonly sourcePixels: { readonly width: number; readonly height: number };
  readonly worldBounds: Bounds;
  readonly playerStart: Vec2;
  readonly occlusionGroups: readonly {
    readonly id: string;
    readonly polygon: readonly (readonly [number, number])[];
    readonly depthAnchorY: number;
  }[];
}

interface ForegroundLayer {
  readonly groupId: string;
  readonly row: number;
  readonly col: number;
  readonly depthAnchorY: number;
  readonly whitePixels: number;
  readonly image: Phaser.GameObjects.Image;
}

interface DepthEntry {
  readonly kind: 'foreground' | 'actor';
  readonly actorId?: 'player' | 'companion';
  readonly groupId?: string;
  readonly row?: number;
  readonly col?: number;
  readonly worldY: number;
  readonly depth: number;
}

declare global {
  interface Window {
    __CAMPAIGN_MAP_TILE_LAB__?: { snapshot: () => object };
  }
}

/**
 * Dev-only M04 texture/depth observation slice. The supplied images and masks
 * remain read-only candidates: this scene intentionally registers no collision
 * and treats the annotated start only as a convenient demo position.
 */
export class CampaignMapTileLabScene extends Phaser.Scene {
  private ready = false;
  private cancelled = false;
  private failed = '';
  private readonly keys = new Set<string>();
  private position: Vec2 = { x: 0, y: 0 };
  private facing: Vec2 = { x: 0, y: -1 };
  private walkMs = 0;
  private companionPosition: Vec2 = { x: 0, y: 0 };
  private companionFacing: Vec2 = { x: 0, y: -1 };
  private companionWalkMs = 0;
  private activeActorId: 'player' | 'companion' = 'player';
  private manifest?: CandidateManifest;
  private layout?: CandidateLayout;
  private actor!: Phaser.GameObjects.Sprite;
  private companion!: Phaser.GameObjects.Sprite;
  private status!: Phaser.GameObjects.Text;
  private readonly foreground: ForegroundLayer[] = [];
  private readonly textureKeys: string[] = [];
  private readonly sourceTextureKeys: string[] = [];
  private nearestNeighborEdgePixelsIgnored = 0;
  private depthOrder: DepthEntry[] = [];
  private uiCamera?: Phaser.Cameras.Scene2D.Camera;
  private keyDownHandler?: (event: KeyboardEvent) => void;
  private keyUpHandler?: (event: KeyboardEvent) => void;
  private blurHandler?: () => void;
  private inspector?: { snapshot: () => object };

  constructor() {
    super({ key: 'CampaignMapTileLabScene' });
  }

  create(): void {
    this.ready = false;
    this.cancelled = false;
    this.failed = '';
    this.keys.clear();
    this.activeActorId = 'player';
    this.walkMs = 0;
    this.companionWalkMs = 0;
    this.foreground.length = 0;
    this.textureKeys.length = 0;
    this.sourceTextureKeys.length = 0;
    this.nearestNeighborEdgePixelsIgnored = 0;
    this.depthOrder = [];
    this.cameras.main.setBackgroundColor(PAPER);
    this.status = this.add.text(22, 18, '载入未审候选纹理…', {
      fontFamily: FONT, fontSize: '18px', color: '#1B1712', backgroundColor: '#E7DFCC',
      padding: { x: 9, y: 6 }, lineSpacing: 4,
    }).setScrollFactor(0).setDepth(30000);
    this.uiCamera = this.cameras.add(0, 0, GAME_CONFIG.width, GAME_CONFIG.height).setZoom(1);
    this.cameras.main.ignore(this.status);
    this.bindKeyboard();

    const snapshot = (): object => this.inspectionSnapshot();
    this.inspector = { snapshot };
    Object.defineProperty(window, '__CAMPAIGN_MAP_TILE_LAB__', { configurable: true, value: this.inspector });

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.cleanup());
    void this.loadCandidatesAndBuild().catch((error: unknown) => {
      if (this.cancelled) return;
      this.failed = error instanceof Error ? error.message : String(error);
      this.status.setText(`候选预览载入失败：${this.failed}`);
      this.ready = false;
    });
  }

  update(_time: number, deltaMs: number): void {
    if (!this.ready) return;
    const input = { x: 0, y: 0 };
    if (this.keys.has('ArrowLeft') || this.keys.has('KeyA')) input.x -= 1;
    if (this.keys.has('ArrowRight') || this.keys.has('KeyD')) input.x += 1;
    if (this.keys.has('ArrowUp') || this.keys.has('KeyW')) input.y -= 1;
    if (this.keys.has('ArrowDown') || this.keys.has('KeyS')) input.y += 1;

    const length = Math.hypot(input.x, input.y);
    const seconds = Math.min(deltaMs, 50) / 1000;
    const speed = 260;
    const previous = this.activeActorId === 'player' ? this.position : this.companionPosition;
    let next = previous;
    if (length > 0) {
      next = {
        x: Phaser.Math.Clamp(previous.x + input.x / length * speed * seconds, this.manifest!.worldBounds.x, this.manifest!.worldBounds.x + this.manifest!.worldBounds.width),
        y: Phaser.Math.Clamp(previous.y + input.y / length * speed * seconds, this.manifest!.worldBounds.y, this.manifest!.worldBounds.y + this.manifest!.worldBounds.height),
      };
    }

    const dx = next.x - previous.x;
    const dy = next.y - previous.y;
    const moving = dx !== 0 || dy !== 0;
    if (this.activeActorId === 'player') {
      this.position = next;
      if (moving) { this.facing = { x: dx, y: dy }; this.walkMs += deltaMs; }
    } else {
      this.companionPosition = next;
      if (moving) { this.companionFacing = { x: dx, y: dy }; this.companionWalkMs += deltaMs; }
    }
    const { frameSizePx, feetYPx, displayScale } = ANIMATION_CONFIG.avatar;
    const column = moving && this.activeActorId === 'player' ? Math.floor(this.walkMs / 125) % 4 : 0;
    this.actor.setPosition(this.position.x, this.position.y)
      .setFrame(directionRow(this.facing) * 4 + column)
      .setOrigin(0.5, feetYPx / frameSizePx)
      .setScale(displayScale);
    const companionColumn = moving && this.activeActorId === 'companion' ? Math.floor(this.companionWalkMs / 125) % 4 : 0;
    this.companion.setPosition(this.companionPosition.x, this.companionPosition.y)
      .setFrame(directionRow(this.companionFacing) * 4 + companionColumn)
      .setOrigin(0.5, feetYPx / frameSizePx).setScale(displayScale);
    this.sortDepths();
    this.status.setText(this.hudText());
  }

  /** Read-only state for the isolated headless candidate check. */
  inspectionSnapshot(): object {
    const manifest = this.manifest;
    const groupIds = new Set(this.foreground.map(layer => layer.groupId));
    const groups = this.layout?.occlusionGroups.map(group => {
      const worldY = group.depthAnchorY * LAYOUT_TO_TEXTURE_SCALE
        * (manifest ? manifest.worldBounds.height / manifest.height : 2);
      return {
        id: group.id,
        depthAnchorY: worldY,
        polygonWorldBounds: this.polygonWorldBounds(group.polygon),
        fragmentCount: this.foreground.filter(layer => layer.groupId === group.id).length,
        present: groupIds.has(group.id),
      };
    }) ?? [];

    return JSON.parse(JSON.stringify({
      scene: 'CampaignMapTileLabScene',
      ready: this.ready,
      failed: this.failed,
      candidateOnly: true,
      candidateStatus: 'unreviewed',
      maskMethod: manifest?.metadata.maskMethod ?? 'nearest-neighbour from 1024 candidate; provisional',
      userApproval: manifest?.metadata.userApproval ?? 'pending',
      collisionRegistered: false,
      productionSpawnAnchor: false,
      activeActorId: this.activeActorId,
      camera: { scrollX: this.cameras.main.scrollX, scrollY: this.cameras.main.scrollY },
      nearestNeighborEdgePixelsIgnored: this.nearestNeighborEdgePixelsIgnored,
      demoStart: this.layout ? {
        x: this.layout.playerStart.x * 8,
        y: this.layout.playerStart.y * 8,
        source: 'annotated demo position only; not a production spawn anchor',
      } : null,
      manifest: manifest ? {
        chapterId: manifest.chapterId,
        mapId: manifest.mapId,
        width: manifest.width,
        height: manifest.height,
        worldBounds: manifest.worldBounds,
        colourTileCount: manifest.tiles.length,
        maskTileCount: manifest.tiles.length,
      } : null,
      player: this.actor ? {
        position: this.position,
        feetWorldY: this.position.y,
        texture: PLAYER_TEXTURE,
        frame: this.actor.frame.name,
        originY: this.actor.originY,
        tint: this.actor.tintTopLeft,
        depth: this.actor.depth,
      } : null,
      companion: this.companion ? {
        id: 'companion',
        role: 'independent-rendering-probe-not-production-npc',
        position: this.companionPosition,
        feetWorldY: this.companionPosition.y,
        texture: PLAYER_TEXTURE,
        frame: this.companion.frame.name,
        originY: this.companion.originY,
        tint: this.companion.tintTopLeft,
        depth: this.companion.depth,
      } : null,
      groups,
      fragments: this.foreground.map(layer => ({
        groupId: layer.groupId,
        row: layer.row,
        col: layer.col,
        depthAnchorY: layer.depthAnchorY,
        whitePixels: layer.whitePixels,
        depth: layer.image.depth,
      })),
      depthOrder: this.depthOrder,
      warnings: [
        '图像是未审候选，不代表经批准的高清生产母图。',
        '候选遮罩由 nearest-neighbor 从 1024 候选图生成，不是正式精修遮罩。',
        'nearest-neighbor 造成的组外边界白像素只在内存中忽略；源遮罩文件保持不变。',
        '场景没有注册碰撞；遮罩未用于碰撞或通行判断。',
        '场景没有生产出生锚；当前落点只复用标注坐标作演示。',
        '第二人物是可切换的独立渲染观察体，不是已交付的NPC或Boss。',
        '这里只观察纹理遮挡和键盘穿越，不能据此宣称 M04 通过。',
      ],
    }));
  }

  private async loadCandidatesAndBuild(): Promise<void> {
    const [manifest, layout] = await Promise.all([
      this.fetchJson<CandidateManifest>(`${CANDIDATE_ROOT}/manifest.json`),
      this.fetchJson<CandidateLayout>(LAYOUT_URL),
    ]);
    if (this.cancelled) return;
    this.validateInputs(manifest, layout);
    this.manifest = manifest;
    this.layout = layout;
    this.position = { x: layout.playerStart.x * 8, y: layout.playerStart.y * 8 };
    const roof = layout.occlusionGroups.find(group => group.id === 'south-gate-front-roof');
    if (!roof) throw new Error('candidate lacks the south-gate group for dual-actor observation');
    this.companionPosition = { x: this.position.x, y: roof.depthAnchorY * 8 + 110 };

    const loadKeys: string[] = [];
    for (const tile of manifest.tiles) {
      const colourKey = this.colourKey(tile.row, tile.col);
      const maskKey = this.maskKey(tile.row, tile.col);
      if (!this.textures.exists(colourKey)) {
        this.load.image(colourKey, `${CANDIDATE_ROOT}/${tile.colour.file}`);
        loadKeys.push(colourKey);
        this.sourceTextureKeys.push(colourKey);
      }
      if (!this.textures.exists(maskKey)) {
        this.load.image(maskKey, `${CANDIDATE_ROOT}/${tile.mask.file}`);
        loadKeys.push(maskKey);
        this.sourceTextureKeys.push(maskKey);
      }
    }
    if (!this.textures.exists(PLAYER_TEXTURE)) {
      this.load.spritesheet(PLAYER_TEXTURE, '/art/actors/player/sheet-transparent.png', {
        frameWidth: ANIMATION_CONFIG.avatar.frameSizePx,
        frameHeight: ANIMATION_CONFIG.avatar.frameSizePx,
      });
      loadKeys.push(PLAYER_TEXTURE);
      this.sourceTextureKeys.push(PLAYER_TEXTURE);
    }
    await this.waitForTextures(loadKeys);
    if (this.cancelled) return;

    this.drawBaseMap(manifest);
    this.extractAndDrawForeground(manifest, layout);
    this.drawActor();
    this.cameras.main.setBounds(manifest.worldBounds.x, manifest.worldBounds.y, manifest.worldBounds.width, manifest.worldBounds.height);
    this.cameras.main.setZoom(0.5).startFollow(this.actor, false, 1, 1);
    this.cameras.main.centerOn(this.position.x, this.position.y);
    this.ready = true;
    this.sortDepths();
    this.status.setText(this.hudText());
  }

  private async fetchJson<T>(url: string): Promise<T> {
    const response = await fetch(url, { cache: 'no-store' });
    if (!response.ok) throw new Error(`HTTP ${response.status} ${url}`);
    return response.json() as Promise<T>;
  }

  private validateInputs(manifest: CandidateManifest, layout: CandidateLayout): void {
    if (manifest.schemaVersion !== 1 || manifest.chapterId !== 'blood-night'
      || manifest.width !== 4096 || manifest.height !== 4096
      || manifest.rows !== GRID || manifest.columns !== GRID
      || manifest.tileWidth !== 1024 || manifest.tileHeight !== 1024
      || manifest.tiles.length !== GRID * GRID) throw new Error('manifest must describe the 4096² 4×4 candidate tile set');
    if (manifest.worldBounds.x !== 0 || manifest.worldBounds.y !== 0
      || manifest.worldBounds.width !== 8192 || manifest.worldBounds.height !== 8192) {
      throw new Error('manifest candidate must map into 8192² worldBounds');
    }
    if (manifest.metadata.notFinal !== true || !manifest.metadata.maskMethod.toLowerCase().includes('nearest-neighbour')) {
      throw new Error('manifest no longer carries the expected unreviewed nearest-neighbour mask warning');
    }
    if (layout.chapterId !== manifest.chapterId || layout.sourcePixels.width * LAYOUT_TO_TEXTURE_SCALE !== manifest.width
      || layout.sourcePixels.height * LAYOUT_TO_TEXTURE_SCALE !== manifest.height
      || layout.worldBounds.x !== manifest.worldBounds.x || layout.worldBounds.y !== manifest.worldBounds.y
      || layout.worldBounds.width !== manifest.worldBounds.width || layout.worldBounds.height !== manifest.worldBounds.height) {
      throw new Error('chapter-one-layout.json does not map 4× into this candidate manifest');
    }

    const seen = new Set<string>();
    for (const tile of manifest.tiles) {
      const id = `${tile.row},${tile.col}`;
      const expectedBounds = {
        x: manifest.worldBounds.x + tile.col * manifest.worldBounds.width / GRID,
        y: manifest.worldBounds.y + tile.row * manifest.worldBounds.height / GRID,
        width: manifest.worldBounds.width / GRID,
        height: manifest.worldBounds.height / GRID,
      };
      if (seen.has(id) || tile.row < 0 || tile.row >= GRID || tile.col < 0 || tile.col >= GRID
        || tile.worldBounds.x !== expectedBounds.x || tile.worldBounds.y !== expectedBounds.y
        || tile.worldBounds.width !== expectedBounds.width || tile.worldBounds.height !== expectedBounds.height
        || tile.colour.file !== `colour/r${String(tile.row).padStart(2, '0')}-c${String(tile.col).padStart(2, '0')}.png`
        || tile.mask.file !== `mask/r${String(tile.row).padStart(2, '0')}-c${String(tile.col).padStart(2, '0')}.png`) {
        throw new Error(`invalid or duplicate manifest tile ${id}`);
      }
      seen.add(id);
    }
    if (seen.size !== GRID * GRID) throw new Error('manifest does not contain the full 4×4 grid');
  }

  private waitForTextures(keys: readonly string[]): Promise<void> {
    if (keys.length === 0) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const failures: string[] = [];
      const onError = (file: Phaser.Loader.File): void => { failures.push(file.key); };
      const onComplete = (): void => {
        this.load.off('loaderror', onError);
        this.events.off(Phaser.Scenes.Events.SHUTDOWN, onShutdown);
        const missing = keys.filter(key => !this.textures.exists(key));
        if (failures.length || missing.length) reject(new Error(`asset load failed: ${[...failures, ...missing].join(', ')}`));
        else resolve();
      };
      const onShutdown = (): void => {
        this.load.off('loaderror', onError).off(Phaser.Loader.Events.COMPLETE, onComplete);
        reject(new Error('scene shut down while candidate assets were loading'));
      };
      this.load.on('loaderror', onError);
      this.load.once(Phaser.Loader.Events.COMPLETE, onComplete);
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, onShutdown);
      this.load.start();
    });
  }

  private drawBaseMap(manifest: CandidateManifest): void {
    for (const tile of manifest.tiles) {
      const image = this.add.image(tile.worldBounds.x, tile.worldBounds.y, this.colourKey(tile.row, tile.col))
        .setOrigin(0, 0).setDisplaySize(tile.worldBounds.width, tile.worldBounds.height).setDepth(0);
      this.registerWorldObject(image);
    }
  }

  private extractAndDrawForeground(manifest: CandidateManifest, layout: CandidateLayout): void {
    const map: OcclusionMap = {
      width: manifest.width,
      height: manifest.height,
      worldBounds: manifest.worldBounds,
    };
    const groups: readonly OcclusionGroup[] = layout.occlusionGroups.map(group => ({
      id: group.id,
      polygon: group.polygon.map(([x, y]) => [x * LAYOUT_TO_TEXTURE_SCALE, y * LAYOUT_TO_TEXTURE_SCALE] as const),
      depthAnchorY: group.depthAnchorY * LAYOUT_TO_TEXTURE_SCALE,
    }));
    const worldPerPixelY = manifest.worldBounds.height / manifest.height;

    for (const tile of manifest.tiles) {
      const colour = this.readColourTile(tile.row, tile.col);
      const mask = this.trimNearestNeighborFringe(this.readMaskTile(tile.row, tile.col), tile.row, tile.col, groups);
      const fragments = extractTileOcclusion(map, colour, mask, groups);
      for (const fragment of fragments) this.addForegroundFragment(fragment);
    }
    if (this.foreground.length === 0) throw new Error('candidate masks produced no foreground fragments');
    for (const layer of this.foreground) {
      const expectedAnchor = layout.occlusionGroups.find(group => group.id === layer.groupId)!.depthAnchorY
        * LAYOUT_TO_TEXTURE_SCALE * worldPerPixelY;
      if (layer.depthAnchorY !== expectedAnchor) throw new Error(`world depth mapping mismatch for ${layer.groupId}`);
    }
  }

  private readColourTile(row: number, col: number): OcclusionColourTile {
    const { pixels, width, height } = this.readTexturePixels(this.colourKey(row, col));
    return { row, col, width, height, channels: 4, pixels };
  }

  private readMaskTile(row: number, col: number): OcclusionMaskTile {
    const { pixels, width, height } = this.readTexturePixels(this.maskKey(row, col));
    const gray = new Uint8Array(width * height);
    for (let i = 0; i < gray.length; i++) {
      const offset = i * 4;
      const value = pixels[offset];
      if (pixels[offset + 1] !== value || pixels[offset + 2] !== value || pixels[offset + 3] !== 255
        || (value !== 0 && value !== 255)) throw new Error(`candidate mask r${row}c${col} is not opaque binary grayscale at pixel ${i}`);
      gray[i] = value;
    }
    return { row, col, width, height, pixels: gray };
  }

  /**
   * Nearest-neighbour enlargement replicates source pixel-centre labels into
   * subpixels outside the exact scaled polygon. Ignore only that <=2.2px edge
   * fringe in a derived buffer so the existing strict extractor can be used;
   * source mask textures and files are never edited or written.
   */
  private trimNearestNeighborFringe(
    mask: OcclusionMaskTile,
    row: number,
    col: number,
    groups: readonly OcclusionGroup[],
  ): OcclusionMaskTile {
    const pixels = mask.pixels.slice();
    for (let i = 0; i < pixels.length; i++) {
      if (pixels[i] !== 255) continue;
      const x = col * mask.width + i % mask.width + 0.5;
      const y = row * mask.height + Math.floor(i / mask.width) + 0.5;
      const owners = groups.filter(group => insidePolygon(group.polygon, x, y));
      if (owners.length > 1) throw new Error(`overlapping candidate groups at (${x}, ${y})`);
      if (owners.length === 1) continue;

      const fringeDistance = Math.min(...groups.flatMap(group => group.polygon.map((point, index) => {
        const next = group.polygon[(index + 1) % group.polygon.length];
        return distanceToSegment(x, y, point[0], point[1], next[0], next[1]);
      })));
      if (fringeDistance > 2.2) throw new Error(`white mask pixel is outside every group beyond nearest-neighbour fringe at (${x}, ${y})`);
      pixels[i] = 0;
      this.nearestNeighborEdgePixelsIgnored++;
    }
    return { ...mask, pixels };
  }

  private readTexturePixels(key: string): { pixels: Uint8ClampedArray; width: number; height: number } {
    const source = this.textures.get(key).getSourceImage() as HTMLImageElement;
    const width = source.naturalWidth || source.width;
    const height = source.naturalHeight || source.height;
    if (width !== 1024 || height !== 1024) throw new Error(`${key} must be a 1024×1024 tile, got ${width}×${height}`);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) throw new Error('2D canvas context unavailable for read-only candidate texture extraction');
    context.drawImage(source, 0, 0);
    const pixels = context.getImageData(0, 0, width, height).data;
    canvas.width = 0;
    canvas.height = 0;
    return { pixels, width, height };
  }

  private addForegroundFragment(fragment: TileOcclusionFragment): void {
    const key = `tile-lab-foreground-${fragment.groupId}-${fragment.row}-${fragment.col}`;
    const canvas = document.createElement('canvas');
    canvas.width = fragment.pixelBounds.width;
    canvas.height = fragment.pixelBounds.height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('2D canvas context unavailable for foreground texture');
    const imageData = context.createImageData(canvas.width, canvas.height);
    imageData.data.set(fragment.rgba);
    context.putImageData(imageData, 0, 0);
    const texture = this.textures.addCanvas(key, canvas);
    if (!texture) throw new Error(`could not create candidate foreground texture ${key}`);
    texture.refresh();
    this.textureKeys.push(key);

    const image = this.add.image(fragment.worldBounds.x, fragment.worldBounds.y, key)
      .setOrigin(0, 0)
      .setDisplaySize(fragment.worldBounds.width, fragment.worldBounds.height);
    this.registerWorldObject(image);
    this.foreground.push({
      groupId: fragment.groupId,
      row: fragment.row,
      col: fragment.col,
      depthAnchorY: fragment.depthAnchorY,
      whitePixels: fragment.whitePixels,
      image,
    });
  }

  private drawActor(): void {
    const { frameSizePx, feetYPx, displayScale } = ANIMATION_CONFIG.avatar;
    this.actor = this.add.sprite(this.position.x, this.position.y, PLAYER_TEXTURE, 12)
      .setOrigin(0.5, feetYPx / frameSizePx).setScale(displayScale).setTint(INK);
    this.registerWorldObject(this.actor);
    this.companion = this.add.sprite(this.companionPosition.x, this.companionPosition.y, PLAYER_TEXTURE, 12)
      .setOrigin(0.5, feetYPx / frameSizePx).setScale(displayScale).setTint(INK);
    this.registerWorldObject(this.companion);
  }

  private sortDepths(): void {
    if (!this.actor) return;
    const entries: Array<{
      readonly kind: 'foreground' | 'actor';
      readonly actorId?: 'player' | 'companion';
      readonly worldY: number;
      readonly groupId?: string;
      readonly row?: number;
      readonly col?: number;
      readonly setDepth: (depth: number) => unknown;
    }> = this.foreground.map(layer => ({
      kind: 'foreground', worldY: layer.depthAnchorY, groupId: layer.groupId, row: layer.row, col: layer.col,
      setDepth: depth => layer.image.setDepth(depth),
    }));
    entries.push({ kind: 'actor', actorId: 'player', worldY: this.position.y, setDepth: depth => this.actor.setDepth(depth) });
    entries.push({ kind: 'actor', actorId: 'companion', worldY: this.companionPosition.y, setDepth: depth => this.companion.setDepth(depth) });
    entries.sort((a, b) => compareOcclusionDepth(a, b)
      || (a.actorId ?? '').localeCompare(b.actorId ?? '')
      || (a.groupId ?? '').localeCompare(b.groupId ?? '')
      || (a.row ?? -1) - (b.row ?? -1)
      || (a.col ?? -1) - (b.col ?? -1));
    this.depthOrder = entries.map((entry, index) => {
      const depth = index + 1;
      entry.setDepth(depth);
      return {
        kind: entry.kind, actorId: entry.actorId, groupId: entry.groupId, row: entry.row, col: entry.col,
        worldY: entry.worldY, depth,
      };
    });
  }

  private polygonWorldBounds(polygon: readonly (readonly [number, number])[]): Bounds {
    const scale = LAYOUT_TO_TEXTURE_SCALE * (this.manifest ? this.manifest.worldBounds.width / this.manifest.width : 2);
    const xs = polygon.map(point => point[0] * scale);
    const ys = polygon.map(point => point[1] * scale);
    const left = Math.min(...xs), top = Math.min(...ys);
    return { x: left, y: top, width: Math.max(...xs) - left, height: Math.max(...ys) - top };
  }

  private hudText(): string {
    const actor = this.activeActorId === 'player' ? this.actor : this.companion;
    return [
      `M04 纹理遮挡候选预览 · 方向键 / WASD 穿越 · Tab 切换人物（${this.activeActorId === 'player' ? '主角' : '观察体'}）`,
      '图像：未审候选；遮罩：nearest-neighbor 从 1024 候选生成（非正式精修）',
      `碰撞：本场景未注册　出生：${this.layout ? '标注演示落点，非生产出生锚' : '无生产出生锚'}`,
      `纹理：${this.manifest?.tiles.length ?? 0} 彩图 + ${this.manifest?.tiles.length ?? 0} 候选遮罩　前景片：${this.foreground.length}　脚底 Y：${Math.round(actor?.y ?? 0)}`,
      `组外 nearest-neighbor 边缘白像素（仅内存忽略）：${this.nearestNeighborEdgePixelsIgnored}`,
      '只用于渲染 / 穿越观察，不编辑源图，不是 M04 生产验收。',
    ].join('\n');
  }

  private bindKeyboard(): void {
    const keyboard = this.input.keyboard;
    this.keyDownHandler = (event: KeyboardEvent): void => {
      if (event.code === 'Tab') {
        event.preventDefault();
        if (this.ready && !this.keys.has('Tab') && !event.repeat) {
          this.keys.clear();
          this.keys.add('Tab');
          this.activeActorId = this.activeActorId === 'player' ? 'companion' : 'player';
          this.cameras.main.startFollow(this.activeActorId === 'player' ? this.actor : this.companion, false, 1, 1);
        }
        return;
      }
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyA', 'KeyD', 'KeyW', 'KeyS'].includes(event.code)) {
        this.keys.add(event.code);
      }
    };
    this.keyUpHandler = (event: KeyboardEvent): void => { this.keys.delete(event.code); };
    this.blurHandler = (): void => this.keys.clear();
    keyboard?.on('keydown', this.keyDownHandler);
    keyboard?.on('keyup', this.keyUpHandler);
    this.game.events.on(Phaser.Core.Events.BLUR, this.blurHandler);
  }

  private registerWorldObject(object: Phaser.GameObjects.GameObject): void {
    this.uiCamera?.ignore(object);
  }

  private colourKey(row: number, col: number): string { return `tile-lab-colour-r${row}-c${col}`; }
  private maskKey(row: number, col: number): string { return `tile-lab-mask-r${row}-c${col}`; }

  private cleanup(): void {
    this.ready = false;
    this.cancelled = true;
    this.keys.clear();
    const keyboard = this.input.keyboard;
    if (this.keyDownHandler) keyboard?.off('keydown', this.keyDownHandler);
    if (this.keyUpHandler) keyboard?.off('keyup', this.keyUpHandler);
    if (this.blurHandler) this.game.events.off(Phaser.Core.Events.BLUR, this.blurHandler);
    if (this.inspector && window.__CAMPAIGN_MAP_TILE_LAB__ === this.inspector) {
      delete window.__CAMPAIGN_MAP_TILE_LAB__;
    }
    for (const key of this.textureKeys) if (this.textures.exists(key)) this.textures.remove(key);
    for (const key of this.sourceTextureKeys) if (this.textures.exists(key)) this.textures.remove(key);
  }
}
