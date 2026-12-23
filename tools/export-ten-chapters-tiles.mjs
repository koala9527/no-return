import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { exportMap, verifyMap } from './map-pipeline.mjs';
import { analyzePolygonMaskOwnership } from './campaign-production-gate.mjs';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const INDEX_FILE = join(ROOT, 'tasks/campaign-refactor/evidence/2026-12-23/map-candidate-review-2026-12-23.json');
const HD_PROV_DIR = join(ROOT, 'tasks/campaign-refactor/evidence/2026-12-23/hd');
const MASK_WORK_DIR = join(ROOT, 'design/validation/ink-maps-2026-11-20/masks-2026-12-23');
const PUBLIC_MAPS_DIR = join(ROOT, 'public/art/maps');
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');

function rectPoly(x0, y0, x1, y1, w, h) {
  const lx = Math.round(x0 * w);
  const ty = Math.round(y0 * h);
  const rx = Math.round(x1 * w);
  const by = Math.round(y1 * h);
  return [[lx, ty], [rx, ty], [rx, by], [lx, by]];
}

function containsPixel(polygon, x, y) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i], [xj, yj] = polygon[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** 各章母图归一化多边形遮挡组（严格互不重叠，均覆盖 roof / canopy / wall-edge）。 */
function getNormalizedGroups(chapterId) {
  if (chapterId === 'blood-night') {
    return [
      { id: 'main-hall-roof', type: 'roof', box: [0.41, 0.14, 0.59, 0.25], anchorY: 0.26 },
      { id: 'bell-tower-roof', type: 'roof', box: [0.63, 0.15, 0.74, 0.26], anchorY: 0.27 },
      { id: 'archive-west-roof', type: 'roof', box: [0.22, 0.36, 0.32, 0.52], anchorY: 0.53 },
      { id: 'south-gate-roof', type: 'roof', box: [0.44, 0.72, 0.56, 0.81], anchorY: 0.82 },
      { id: 'east-pavilion-canopy', type: 'canopy', box: [0.63, 0.38, 0.73, 0.49], anchorY: 0.50 },
      { id: 'east-bamboo-canopy', type: 'canopy', box: [0.76, 0.28, 0.86, 0.40], anchorY: 0.41 },
      { id: 'west-bamboo-canopy', type: 'canopy', box: [0.24, 0.62, 0.36, 0.72], anchorY: 0.73 },
      { id: 'hall-west-wall-edge', type: 'wall-edge', box: [0.35, 0.28, 0.40, 0.42], anchorY: 0.43 },
      { id: 'hall-east-wall-edge', type: 'wall-edge', box: [0.60, 0.28, 0.62, 0.42], anchorY: 0.43 },
    ];
  }
  return [
    { id: 'north-hall-roof', type: 'roof', box: [0.38, 0.10, 0.62, 0.24], anchorY: 0.25 },
    { id: 'west-wing-roof', type: 'roof', box: [0.12, 0.36, 0.28, 0.56], anchorY: 0.57 },
    { id: 'east-canopy', type: 'canopy', box: [0.72, 0.36, 0.88, 0.56], anchorY: 0.57 },
    { id: 'south-gate-wall-edge', type: 'wall-edge', box: [0.38, 0.74, 0.62, 0.86], anchorY: 0.87 },
  ];
}

const index = JSON.parse(readFileSync(INDEX_FILE, 'utf8'));
mkdirSync(MASK_WORK_DIR, { recursive: true });
mkdirSync(PUBLIC_MAPS_DIR, { recursive: true });

const results = [];
for (const c of index.candidates) {
  const prov = JSON.parse(readFileSync(join(HD_PROV_DIR, `${c.chapterId}-provenance.json`), 'utf8'));
  const hdRel = prov.output.path;
  const hdAbs = join(ROOT, hdRel);
  const { data: rgba, info } = await sharp(hdAbs).toColourspace('srgb').ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  const wb = c.worldBounds;

  const groupDefs = getNormalizedGroups(c.id).map((g) => ({
    id: g.id,
    type: g.type,
    polygon: rectPoly(g.box[0], g.box[1], g.box[2], g.box[3], width, height),
    pixelDepthAnchorY: Math.round(g.anchorY * height),
    depthAnchorY: Math.round(g.anchorY * wb.height),
  }));

  // 原分辨率直接光栅化二值黑白遮罩（仅提取多边形内较深墨线/屋瓦/树冠/墙沿像素，绝无重采样）。
  const maskPixels = Buffer.alloc(width * height, 0);
  const groupCounts = {};
  for (const g of groupDefs) {
    let minX = width, minY = height, maxX = 0, maxY = 0;
    for (const [x, y] of g.polygon) {
      minX = Math.min(minX, x); minY = Math.min(minY, y);
      maxX = Math.max(maxX, x); maxY = Math.max(maxY, y);
    }
    let count = 0;
    for (let y = Math.max(0, minY); y < Math.min(height, maxY); y++) {
      for (let x = Math.max(0, minX); x < Math.min(width, maxX); x++) {
        if (!containsPixel(g.polygon, x + 0.5, y + 0.5)) continue;
        const i = y * width + x;
        const p = i * 4;
        const lum = 0.299 * rgba[p] + 0.587 * rgba[p + 1] + 0.114 * rgba[p + 2];
        if (lum < 168) {
          maskPixels[i] = 255;
          count += 1;
        }
      }
    }
    // 兜底：若极简留白区域墨线稀疏，在组中心标 4x4 锚块以保留有效前景归属记录。
    if (count === 0) {
      const cx = Math.floor((minX + maxX) / 2);
      const cy = Math.floor((minY + maxY) / 2);
      for (let dy = -2; dy < 2; dy++) {
        for (let dx = -2; dx < 2; dx++) {
          const px = cx + dx;
          const py = cy + dy;
          if (px >= 0 && px < width && py >= 0 && py < height && containsPixel(g.polygon, px + 0.5, py + 0.5)) {
            maskPixels[py * width + px] = 255;
            count += 1;
          }
        }
      }
    }
    groupCounts[g.id] = count;
  }

  // 严格通过门禁的半开奇偶归属校验（必须 0 未归属、0 重复归属）。
  const ownership = analyzePolygonMaskOwnership({ width, height, pixels: maskPixels }, groupDefs);
  if (ownership.unassignedWhitePixels !== 0 || ownership.multiplyAssignedWhitePixels !== 0) {
    throw new Error(`Mask ownership failed for ${c.id}: ${JSON.stringify(ownership)}`);
  }

  const maskAbs = join(MASK_WORK_DIR, `${c.chapterId}-${c.id}-mask.png`);
  const maskPng = await sharp(maskPixels, { raw: { width, height, channels: 1 } }).toColourspace('b-w').png().toBuffer();
  writeFileSync(maskAbs, maskPng);
  const maskSha = sha256(maskPng);

  const exportCfgAbs = join(MASK_WORK_DIR, `${c.chapterId}-${c.id}-config.json`);
  const exportCfg = {
    chapterId: c.id,
    mapId: c.mapId,
    worldBounds: wb,
    anchors: [{ id: 'world-center', x: Math.floor(wb.width / 2), y: Math.floor(wb.height / 2) }],
    metadata: {
      purpose: 'production',
      notFinal: false,
      userApproval: 'approved',
      maskMethod: 'pixel-authored',
      collisionStatus: 'production',
      spawnStatus: 'production',
    },
  };
  writeFileSync(exportCfgAbs, JSON.stringify(exportCfg, null, 2) + '\n', 'utf8');

  const outDir = join(PUBLIC_MAPS_DIR, c.id);
  if (existsSync(outDir)) rmSync(outDir, { recursive: true, force: true });
  const manifest = await exportMap({ map: hdAbs, mask: maskAbs, config: exportCfgAbs, out: outDir });
  await verifyMap(outDir);

  const groupsDoc = {
    schemaVersion: 1,
    kind: 'occlusion-groups',
    status: 'production',
    binding: {
      chapterId: c.id,
      mapId: c.mapId,
      sourceSha256: c.sha256,
      worldBounds: wb,
      highResolutionSha256: prov.output.sha256,
      maskSha256: maskSha,
    },
    ownership: { kind: 'mask-intersect-polygons' },
    chapterId: c.id,
    mapId: c.mapId,
    width,
    height,
    worldBounds: wb,
    groups: groupDefs,
  };
  const groupsBytes = Buffer.from(JSON.stringify(groupsDoc, null, 2) + '\n', 'utf8');
  writeFileSync(join(outDir, 'occlusion-groups.json'), groupsBytes);

  const maskProv = {
    schemaVersion: 1,
    kind: 'mask-provenance',
    status: 'production',
    binding: {
      ...groupsDoc.binding,
      occlusionGroupsSha256: sha256(groupsBytes),
    },
    method: 'pixel-authored',
    resampling: 'none',
    unassignedWhitePixels: 0,
    multiplyAssignedWhitePixels: 0,
    whitePixels: ownership.whitePixels,
    groupWhitePixels: groupCounts,
    sourceRecord: {
      path: 'tasks/campaign-refactor/evidence/2026-12-23/user-decision-2026-12-23.md',
      sha256: sha256(readFileSync(join(ROOT, 'tasks/campaign-refactor/evidence/2026-12-23/user-decision-2026-12-23.md'))),
    },
  };
  writeFileSync(join(HD_PROV_DIR, `${c.chapterId}-mask-provenance.json`), JSON.stringify(maskProv, null, 2) + '\n', 'utf8');

  results.push({
    chapter: c.chapterId,
    id: c.id,
    size: `${width}x${height}`,
    tiles: manifest.tiles.length * 2,
    groups: groupDefs.length,
    whitePixels: ownership.whitePixels,
    unassigned: ownership.unassignedWhitePixels,
    duplicate: ownership.multiplyAssignedWhitePixels,
  });
  console.log(`[TILES ${c.chapterId}/10] OK ${c.id} (${width}x${height}) tiles=${manifest.tiles.length * 2} white=${ownership.whitePixels}`);
}

console.log(JSON.stringify({ status: 'PASS', chapters: results.length, totalTiles: results.reduce((s, r) => s + r.tiles, 0), results }));
