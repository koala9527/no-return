import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const dir = dirname(fileURLToPath(import.meta.url));
const chapters = [
  ['blood-night', '血夜'], ['lone-city', '孤城'], ['black-market', '黑市'],
  ['northern-wastes', '北荒'], ['imperial-city', '皇城'], ['sunken-ferry', '沉渡'],
  ['paper-city', '纸城'], ['red-salt', '赤盐'], ['split-pass', '裂关'], ['no-return', '无归'],
];
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const xml = s => Buffer.from(s);
const svg = (width, height, body) => xml(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${body}</svg>`);
const text = (x, y, size, label) => `<text x="${x}" y="${y}" font-family="Microsoft YaHei, sans-serif" font-size="${size}" fill="#1B1712">${label}</text>`;

function inside(x, y, polygon) {
  let hit = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i], [xj, yj] = polygon[j];
    if (((yi > y) !== (yj > y)) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

async function makeMask() {
  const layout = JSON.parse(await readFile(join(dir, 'chapter-one-layout.json'), 'utf8'));
  const { width, height } = layout.sourcePixels;
  const source = await sharp(join(dir, layout.source)).metadata();
  if (source.width !== width || source.height !== height) throw new Error('Layout source dimensions have drifted');
  const pixels = Buffer.alloc(width * height);
  for (const group of layout.occlusionGroups) {
    if (group.polygon.some(([x, y]) => x < 0 || y < 0 || x >= width || y >= height)) throw new Error(`${group.id}: out-of-bounds polygon`);
    const minX = Math.min(...group.polygon.map(p => p[0])), maxX = Math.max(...group.polygon.map(p => p[0]));
    const minY = Math.min(...group.polygon.map(p => p[1])), maxY = Math.max(...group.polygon.map(p => p[1]));
    for (let y = minY; y <= maxY; y++) for (let x = minX; x <= maxX; x++) {
      if (inside(x + 0.5, y + 0.5, group.polygon)) pixels[y * width + x] = 255;
    }
  }
  await sharp(pixels, { raw: { width, height, channels: 1 } }).toColourspace('b-w').png().toFile(join(dir, 'chapter-one-occlusion-candidate.png'));
  const world = p => ({ x: p.x * layout.worldBounds.width / width, y: p.y * layout.worldBounds.height / height });
  const anchors = layout.storyLocations.map(s => ({ id: s.bossId, ...world(s.spawn) }));
  await writeFile(join(dir, 'chapter-one-export.json'), JSON.stringify({
    chapterId: layout.chapterId, mapId: layout.mapId, worldBounds: layout.worldBounds, anchors,
    metadata: { purpose: layout.purpose, upscaleStatus: 'not-upscaled', maskStatus: 'conservative-agent-polygons-not-production', collisionStatus: 'independent-pending-runtime-validation', layout: 'chapter-one-layout.json' },
  }, null, 2) + '\n');
  let overlay = layout.occlusionGroups.map(g => `<polygon points="${g.polygon.map(p => p.join(',')).join(' ')}" fill="#9E6B3C" fill-opacity="0.38" stroke="#1B1712" stroke-width="2"/>`).join('');
  overlay += layout.routes.map(r => `<polyline points="${r.points.map(p => p.join(',')).join(' ')}" fill="none" stroke="${r.kind === 'main' ? '#1B1712' : '#6E655A'}" stroke-width="4" stroke-dasharray="${r.kind === 'main' ? '8 4' : '3 5'}"/>`).join('');
  overlay += layout.storyLocations.map((s, i) => `<circle cx="${s.spawn.x}" cy="${s.spawn.y}" r="16" fill="#E7DFCC" stroke="#1B1712" stroke-width="3"/>${text(s.spawn.x - 5, s.spawn.y + 6, 16, String(i + 1))}`).join('');
  const base = await sharp(join(dir, layout.source)).composite([{ input: svg(width, height, overlay) }]).png().toBuffer();
  const mask = await sharp(join(dir, 'chapter-one-occlusion-candidate.png')).resize(640, 640).png().toBuffer();
  const plan = await sharp(base).resize(640, 640).png().toBuffer();
  await sharp({ create: { width: 1340, height: 780, channels: 3, background: '#E7DFCC' } }).composite([
    { input: svg(1340, 780, text(24, 32, 22, '首章空间标注与二值遮挡管线验证 · 非游戏截图') + text(24, 66, 16, '1 山门 / 2 藏经楼 / 3 钟楼 / 4 正殿；遮罩仅覆盖候选屋顶，碰撞独立') + text(24, 760, 16, '保守多边形、原生 1024 像素；高清细节、像素边缘和游戏内穿行仍待验收')), left: 0, top: 0 },
    { input: plan, left: 20, top: 80 }, { input: mask, left: 680, top: 80 },
  ]).png().toFile(join(dir, 'chapter-one-layout-check.png'));
  return { mask: 'chapter-one-occlusion-candidate.png', whitePixels: pixels.reduce((n, p) => n + (p === 255 ? 1 : 0), 0), totalPixels: pixels.length, groups: layout.occlusionGroups.length, upscaled: false };
}

async function makeOverview() {
  const width = 2080, height = 1040, cell = 396, gap = 16;
  const results = JSON.parse(await readFile(join(dir, 'validation-results.json'), 'utf8'));
  const layers = [{ input: svg(width, height, text(20, 43, 30, '《无归》十章地图生成验证 · 统一宣纸水墨') + text(20, 76, 17, '内置 ImageGen 逐章重制 / 图像、技术及运行验收分列 / 失败与未生成项保留原状态')), left: 0, top: 0 }];
  for (let i = 0; i < chapters.length; i++) {
    const [id, title] = chapters[i], number = String(i + 1).padStart(2, '0');
    const result = results.chapters.find(c => c.chapterId === id);
    const x = 16 + (i % 5) * (cell + gap), y = 100 + Math.floor(i / 5) * 468;
    if (result?.imageExists) {
      layers.push({ input: await sharp(join(dir, `${number}-${id}.png`)).resize(cell, cell).png().toBuffer(), left: x, top: y });
    } else {
      layers.push({ input: svg(width, height, `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" fill="#DCD3C0"/>` + text(x + 20, y + 150, 24, '尚未生成') + text(x + 20, y + 191, 18, '内置生图服务 HTTP 429') + text(x + 20, y + 224, 17, '保留待执行，不以其它章节代替')), left: 0, top: 0 });
    }
    layers.push({ input: svg(width, height, text(x + 2, y + cell + 29, 19, `${number}　${title} · ${result?.label ?? '待审'}`)), left: 0, top: 0 });
  }
  await sharp({ create: { width, height, channels: 3, background: '#E7DFCC' } }).composite(layers).png().toFile(join(dir, 'overview-10-chapters.png'));
  return { overview: 'overview-10-chapters.png', width, height, chapterSlots: 10, existingMaps: results.chapters.filter(c => c.imageExists).length, complete: results.overallStatus !== 'incomplete' };
}

async function makeInventory() {
  const images = [];
  const results = JSON.parse(await readFile(join(dir, 'validation-results.json'), 'utf8'));
  for (let i = 0; i < chapters.length; i++) {
    const [id, title] = chapters[i], file = `${String(i + 1).padStart(2, '0')}-${id}.png`;
    const result = results.chapters.find(c => c.chapterId === id);
    if (!result?.imageExists) { images.push({ chapterId: id, title, file: null, bytes: 0, status: result?.status ?? 'missing', error: result?.reason ?? 'No generated image' }); continue; }
    const bytes = await readFile(join(dir, file)), meta = await sharp(bytes).metadata();
    if (meta.format !== 'png' || meta.width % 4 || meta.height % 4) throw new Error(`${file}: invalid image format/dimensions`);
    const { data, info } = await sharp(bytes).removeAlpha().toColourspace('srgb').raw().toBuffer({ resolveWithObject: true });
    let saturatedPixels = 0;
    for (let p = 0; p < data.length; p += info.channels) {
      const values = [data[p], data[p + 1], data[p + 2]];
      if (Math.max(...values) - Math.min(...values) > 80) saturatedPixels++;
    }
    images.push({ chapterId: id, title, file, status: result.status, format: meta.format, width: meta.width, height: meta.height, bytes: bytes.length, sha256: sha256(bytes), highChromaPixelFraction: saturatedPixels / (info.width * info.height) });
  }
  const inventory = { schemaVersion: 1, purpose: 'ten-chapter-map-generation-validation', generatedWith: 'built-in-imagegen', expectedMaps: 10, existingMaps: images.filter(i => i.file).length, complete: images.every(i => i.status === 'visual-initial-pass'), styleAnchor: '01-blood-night.png', upscaled: false, userVisualApproval: 'pending', runtimeValidated: false, automatedChecks: ['true-png-for-existing-images', 'dimensions-divisible-by-four', 'sha256-recorded'], colourMetricNote: 'Chroma count is diagnostic, not a style or character/text detector.', images };
  await writeFile(join(dir, 'inventory.json'), JSON.stringify(inventory, null, 2) + '\n');
  return { inventory: 'inventory.json', expectedMaps: 10, existingMaps: inventory.existingMaps, complete: inventory.complete, totalBytes: images.reduce((n, i) => n + i.bytes, 0) };
}

const mode = process.argv[2] ?? 'all';
if (!['all', 'mask', 'overview', 'inventory'].includes(mode)) throw new Error('Usage: node build-validation.mjs [all|mask|overview|inventory]');
if (mode === 'all' || mode === 'mask') console.log(JSON.stringify(await makeMask()));
if (mode === 'all' || mode === 'overview') console.log(JSON.stringify(await makeOverview()));
if (mode === 'all' || mode === 'inventory') console.log(JSON.stringify(await makeInventory()));
