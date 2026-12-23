import Phaser from 'phaser';
import {
  extractTileOcclusion,
  type OcclusionGroup,
} from '@/gameplay/level/campaign-occlusion';

interface TileBounds {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

interface MapTileEntry {
  readonly row: number;
  readonly col: number;
  readonly worldBounds: TileBounds;
  readonly colour: { readonly file: string };
  readonly mask: { readonly file: string };
}

interface MapManifest {
  readonly schemaVersion: number;
  readonly chapterId: string;
  readonly mapId: string;
  readonly width: number;
  readonly height: number;
  readonly rows: number;
  readonly columns: number;
  readonly tileWidth: number;
  readonly tileHeight: number;
  readonly worldBounds: TileBounds;
  readonly tiles: readonly MapTileEntry[];
}

interface OcclusionGroupFile {
  readonly schemaVersion: number;
  readonly chapterId: string;
  readonly mapId: string;
  readonly width: number;
  readonly height: number;
  readonly worldBounds: TileBounds;
  readonly groups: readonly {
    readonly id: string;
    readonly type: string;
    readonly polygon: readonly (readonly [number, number])[];
    readonly depthAnchorY: number;
    readonly pixelDepthAnchorY: number;
  }[];
}

export interface CampaignMapRendererSnapshot {
  status: 'idle' | 'loading' | 'loaded' | 'error';
  chapterId: string;
  mapId: string;
  width: number;
  height: number;
  tileCount: number;
  groupCount: number;
  foregroundFragments: number;
  error?: string;
}

async function loadHtmlImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image: ${url}`));
    img.src = url;
  });
}

function readRgba(img: HTMLImageElement, width: number, height: number): Uint8ClampedArray {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('2D canvas context unavailable');
  ctx.drawImage(img, 0, 0, width, height);
  return ctx.getImageData(0, 0, width, height).data;
}

function rgbaToBinaryMask(rgba: Uint8ClampedArray, width: number, height: number): Uint8Array {
  const out = new Uint8Array(width * height);
  for (let i = 0; i < out.length; i++) {
    out[i] = rgba[i * 4] >= 128 ? 255 : 0;
  }
  return out;
}

/**
 * 生产版水墨 4×4 瓦片地图与前后遮挡渲染器（M04）。
 * - 底图 16 片平铺于 `worldBounds`（depth `-10`），不遮挡角色。
 * - 前景裁片由 `extractTileOcclusion` 按严格黑白二值遮罩提取，并以组级世界坐标
 *   `depthAnchorY` 参与和玩家/Boss/NPC 的 Y 排序（真正的前后穿过遮挡）。
 */
export class CampaignMapRenderer {
  private destroyed = false;
  private status: CampaignMapRendererSnapshot['status'] = 'idle';
  private mapId = '';
  private width = 0;
  private height = 0;
  private tileCount = 0;
  private groupCount = 0;
  private foregroundFragments = 0;
  private errorMessage: string | undefined;
  private readonly textureKeys: string[] = [];
  private readonly objects: Phaser.GameObjects.GameObject[] = [];

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly chapterId: string,
    private readonly targetWorldBounds: TileBounds,
    private readonly onObjectAdded: (obj: Phaser.GameObjects.GameObject) => void,
  ) {}

  async load(): Promise<void> {
    if (this.destroyed) return;
    this.status = 'loading';
    const root = `/art/maps/${this.chapterId}`;
    try {
      const [manifestRes, groupsRes] = await Promise.all([
        fetch(`${root}/manifest.json`),
        fetch(`${root}/occlusion-groups.json`),
      ]);
      if (!manifestRes.ok || !groupsRes.ok) {
        throw new Error(`Map metadata missing for ${this.chapterId} (${manifestRes.status}/${groupsRes.status})`);
      }
      const manifest = (await manifestRes.json()) as MapManifest;
      const groupsFile = (await groupsRes.json()) as OcclusionGroupFile;
      if (this.destroyed) return;

      this.mapId = manifest.mapId;
      this.width = manifest.width;
      this.height = manifest.height;
      this.groupCount = groupsFile.groups.length;

      const scaleX = this.targetWorldBounds.width / manifest.worldBounds.width;
      const scaleY = this.targetWorldBounds.height / manifest.worldBounds.height;

      const pixelGroups: OcclusionGroup[] = groupsFile.groups.map((g) => ({
        id: g.id,
        polygon: g.polygon,
        depthAnchorY: g.pixelDepthAnchorY,
      }));
      const worldDepthByGroup = new Map(
        groupsFile.groups.map((g) => [g.id, this.targetWorldBounds.y + g.depthAnchorY * scaleY]),
      );

      const prefix = `inkmap_${this.chapterId}_${Date.now()}`;
      let loadedTiles = 0;
      let fragmentsCount = 0;

      for (const tile of manifest.tiles) {
        if (this.destroyed) return;
        const [colourImg, maskImg] = await Promise.all([
          loadHtmlImage(`${root}/${tile.colour.file}`),
          loadHtmlImage(`${root}/${tile.mask.file}`),
        ]);
        if (this.destroyed) return;

        const baseKey = `${prefix}_t_${tile.row}_${tile.col}`;
        this.scene.textures.addImage(baseKey, colourImg);
        this.textureKeys.push(baseKey);

        const wx = this.targetWorldBounds.x + tile.worldBounds.x * scaleX;
        const wy = this.targetWorldBounds.y + tile.worldBounds.y * scaleY;
        const ww = tile.worldBounds.width * scaleX;
        const wh = tile.worldBounds.height * scaleY;

        const baseSprite = this.scene.add.image(wx, wy, baseKey)
          .setOrigin(0, 0)
          .setDisplaySize(ww, wh)
          .setDepth(-10);
        this.registerObject(baseSprite);
        loadedTiles += 1;

        // 提取前景遮挡裁片（严格仅对有遮挡组覆盖的瓦片创建透明画布）。
        const colourRgba = readRgba(colourImg, manifest.tileWidth, manifest.tileHeight);
        const maskRgba = readRgba(maskImg, manifest.tileWidth, manifest.tileHeight);
        const maskPixels = rgbaToBinaryMask(maskRgba, manifest.tileWidth, manifest.tileHeight);
        const fragments = extractTileOcclusion(
          { width: manifest.width, height: manifest.height, worldBounds: manifest.worldBounds },
          { row: tile.row, col: tile.col, width: manifest.tileWidth, height: manifest.tileHeight, pixels: colourRgba, channels: 4 },
          { row: tile.row, col: tile.col, width: manifest.tileWidth, height: manifest.tileHeight, pixels: maskPixels },
          pixelGroups,
        );
        for (const frag of fragments) {
          const canvas = document.createElement('canvas');
          canvas.width = frag.pixelBounds.width;
          canvas.height = frag.pixelBounds.height;
          const ctx = canvas.getContext('2d');
          if (!ctx) continue;
          const imgData = new ImageData(new Uint8ClampedArray(frag.rgba), frag.pixelBounds.width, frag.pixelBounds.height);
          ctx.putImageData(imgData, 0, 0);
          const fragKey = `${prefix}_fg_${tile.row}_${tile.col}_${frag.groupId}`;
          this.scene.textures.addCanvas(fragKey, canvas);
          this.textureKeys.push(fragKey);
          const fx = this.targetWorldBounds.x + frag.worldBounds.x * scaleX;
          const fy = this.targetWorldBounds.y + frag.worldBounds.y * scaleY;
          const fw = frag.worldBounds.width * scaleX;
          const fh = frag.worldBounds.height * scaleY;
          const depth = worldDepthByGroup.get(frag.groupId) ?? (this.targetWorldBounds.y + frag.depthAnchorY * scaleY);
          const fgImg = this.scene.add.image(fx, fy, fragKey)
            .setOrigin(0, 0)
            .setDisplaySize(fw, fh)
            .setDepth(depth);
          this.registerObject(fgImg);
          fragmentsCount += 1;
        }
      }

      this.tileCount = loadedTiles;
      this.foregroundFragments = fragmentsCount;
      this.status = 'loaded';
    } catch (error) {
      if (this.destroyed) return;
      this.errorMessage = error instanceof Error ? error.message : String(error);
      this.status = 'error';
    }
  }

  snapshot(): CampaignMapRendererSnapshot {
    return {
      status: this.status,
      chapterId: this.chapterId,
      mapId: this.mapId,
      width: this.width,
      height: this.height,
      tileCount: this.tileCount,
      groupCount: this.groupCount,
      foregroundFragments: this.foregroundFragments,
      ...(this.errorMessage ? { error: this.errorMessage } : {}),
    };
  }

  destroy(): void {
    this.destroyed = true;
    for (const obj of this.objects) obj.destroy();
    this.objects.length = 0;
    for (const key of this.textureKeys) {
      if (this.scene.textures.exists(key)) this.scene.textures.remove(key);
    }
    this.textureKeys.length = 0;
  }

  private registerObject(obj: Phaser.GameObjects.GameObject): void {
    this.objects.push(obj);
    this.onObjectAdded(obj);
  }
}
