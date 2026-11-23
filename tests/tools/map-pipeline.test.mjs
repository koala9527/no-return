import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import sharp from 'sharp';

const cli = resolve('tools/map-pipeline.mjs');
const hash = (data) => createHash('sha256').update(data).digest('hex');
const run = (...args) => spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8' });

async function fixture(t, { width = 12, height = 8 } = {}) {
  const root = await mkdtemp(join(tmpdir(), 'no-return-map-test-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const map = join(root, 'map.png');
  const mask = join(root, 'mask.png');
  const config = join(root, 'config.json');
  const out = join(root, 'tiles');
  const pixels = Buffer.alloc(width * height * 4);
  const maskPixels = Buffer.alloc(width * height);
  for (let i = 0; i < width * height; i++) {
    pixels.set([i % 256, (i * 3) % 256, (i * 7) % 256, 255], i * 4);
    maskPixels[i] = i % 3 === 0 ? 255 : 0;
  }
  await sharp(pixels, { raw: { width, height, channels: 4 } }).png().toFile(map);
  await sharp(maskPixels, { raw: { width, height, channels: 1 } }).toColourspace('b-w').png().toFile(mask);
  const settings = { chapterId: 'blood-night', mapId: 'tianyue-mountain', worldBounds: { x: 40, y: 80, width: 1200, height: 800 }, anchors: [{ id: 'start', x: 50, y: 90 }] };
  await writeFile(config, JSON.stringify(settings));
  return { root, map, mask, config, out, pixels, maskPixels, settings, width, height };
}

function exportFixture(f) {
  const result = run('export', '--map', f.map, '--mask', f.mask, '--config', f.config, '--out', f.out);
  assert.equal(result.status, 0, result.stderr || result.stdout);
  return result;
}

async function manifest(f) { return JSON.parse(await readFile(join(f.out, 'manifest.json'), 'utf8')); }
async function saveManifest(f, m) { await writeFile(join(f.out, 'manifest.json'), JSON.stringify(m)); }
function rejected(result, pattern) {
  assert.equal(result.status, 1, result.stderr || result.stdout);
  assert.match(result.stderr, pattern);
}

test('exports exactly 16 paired PNG tiles and maps independent world coordinates', async (t) => {
  const f = await fixture(t);
  assert.match(exportFixture(f).stdout, /EXPORTED 16 colour \+ 16 mask/);
  const m = await manifest(f);
  assert.equal(m.schemaVersion, 1);
  assert.equal(m.chapterId, f.settings.chapterId);
  assert.equal(m.mapId, f.settings.mapId);
  assert.deepEqual(m.worldBounds, f.settings.worldBounds);
  assert.equal(m.tiles.length, 16);
  assert.deepEqual(m.tiles[0].worldBounds, { x: 40, y: 80, width: 300, height: 200 });
  assert.deepEqual(m.tiles.at(-1).worldBounds, { x: 940, y: 680, width: 300, height: 200 });
  assert.equal(m.sources.map.sha256, hash(await readFile(f.map)));
  assert.equal((await readdir(join(f.out, 'colour'))).length, 16);
  assert.equal((await readdir(join(f.out, 'mask'))).length, 16);
  assert.equal(run('verify', '--dir', f.out).status, 0);
});

test('reassembles every colour and mask pixel without resizing, loss, gaps or overlaps', async (t) => {
  const f = await fixture(t);
  exportFixture(f);
  const m = await manifest(f);
  const colour = Buffer.alloc(f.pixels.length);
  const mask = Buffer.alloc(f.maskPixels.length);
  for (const tile of m.tiles) {
    const a = await sharp(join(f.out, tile.colour.file)).ensureAlpha().raw().toBuffer();
    const b = await sharp(join(f.out, tile.mask.file)).toColourspace('b-w').raw().toBuffer();
    for (let y = 0; y < m.tileHeight; y++) {
      const global = (tile.row * m.tileHeight + y) * f.width + tile.col * m.tileWidth;
      a.copy(colour, global * 4, y * m.tileWidth * 4, (y + 1) * m.tileWidth * 4);
      b.copy(mask, global, y * m.tileWidth, (y + 1) * m.tileWidth);
    }
  }
  assert.deepEqual(colour, f.pixels);
  assert.deepEqual(mask, f.maskPixels);
  assert.equal(m.sources.map.pixelSha256, hash(colour));
  assert.equal(m.sources.mask.pixelSha256, hash(mask));
});

test('records caller validation purpose while reporting native pixels and crop-only processing', async (t) => {
  const f = await fixture(t);
  f.settings.metadata = { purpose: 'native-validation', upscaleStatus: 'not-upscaled' };
  await writeFile(f.config, JSON.stringify(f.settings));
  exportFixture(f);
  const m = await manifest(f);
  assert.deepEqual(m.metadata, f.settings.metadata);
  assert.deepEqual(m.inputResolution, { width: 12, height: 8 });
  assert.deepEqual(m.processing, { operation: 'lossless-crop-only', resized: false });
});

for (const width of [10, 1]) test(`rejects a ${width}px-wide mother image without 4-way divisibility`, async (t) => {
  const f = await fixture(t, { width });
  rejected(run('export', '--map', f.map, '--mask', f.mask, '--config', f.config, '--out', f.out), /divisible by 4/);
});

test('rejects mismatched full-size mask before creating output', async (t) => {
  const f = await fixture(t);
  await sharp({ create: { width: 16, height: 8, channels: 3, background: 'black' } }).png().toFile(f.mask);
  rejected(run('export', '--map', f.map, '--mask', f.mask, '--config', f.config, '--out', f.out), /same dimensions/);
  await assert.rejects(readFile(join(f.out, 'manifest.json')), { code: 'ENOENT' });
});

for (const [name, background, pattern] of [
  ['mid-gray', { r: 128, g: 128, b: 128 }, /binary/],
  ['coloured', { r: 255, g: 0, b: 0 }, /neutral|binary/],
  ['transparent', { r: 0, g: 0, b: 0, alpha: 0 }, /transparent|alpha/],
]) test(`rejects ${name} mask pixels`, async (t) => {
  const f = await fixture(t);
  await sharp({ create: { width: f.width, height: f.height, channels: 4, background } }).png().toFile(f.mask);
  rejected(run('export', '--map', f.map, '--mask', f.mask, '--config', f.config, '--out', f.out), pattern);
});

test('rejects JPEG mask even when its filename ends with png', async (t) => {
  const f = await fixture(t);
  await sharp({ create: { width: f.width, height: f.height, channels: 3, background: 'black' } }).jpeg().toFile(f.mask);
  rejected(run('export', '--map', f.map, '--mask', f.mask, '--config', f.config, '--out', f.out), /mask.*PNG/i);
});

for (const [name, mutate, pattern] of [
  ['fractional world bounds', s => { s.worldBounds.width = 1200.5; }, /integer/],
  ['invalid chapter ID', s => { s.chapterId = '../chapter'; }, /chapterId/],
  ['out-of-bounds anchor', s => { s.anchors[0].x = 1241; }, /anchor.*bounds/i],
]) test(`rejects ${name}`, async (t) => {
  const f = await fixture(t);
  mutate(f.settings);
  await writeFile(f.config, JSON.stringify(f.settings));
  rejected(run('export', '--map', f.map, '--mask', f.mask, '--config', f.config, '--out', f.out), pattern);
});

test('refuses to overwrite an existing output directory and leaves it intact', async (t) => {
  const f = await fixture(t);
  await mkdir(f.out);
  await writeFile(join(f.out, 'keep.txt'), 'do not replace');
  rejected(run('export', '--map', f.map, '--mask', f.mask, '--config', f.config, '--out', f.out), /already exists/);
  assert.equal(await readFile(join(f.out, 'keep.txt'), 'utf8'), 'do not replace');
});

for (const [name, mutate, pattern] of [
  ['missing tile', async (f, m) => { await rm(join(f.out, m.tiles[0].colour.file)); }, /missing|ENOENT/],
  ['extra tile', async (f) => { await writeFile(join(f.out, 'colour', 'extra.png'), 'bad'); }, /exactly|unexpected|count/],
  ['extra root image', async (f) => { await writeFile(join(f.out, 'extra.png'), 'bad'); }, /exactly|unexpected|count/],
  ['duplicate coordinates', async (f, m) => { m.tiles[1].row = m.tiles[0].row; m.tiles[1].col = m.tiles[0].col; await saveManifest(f, m); }, /duplicate|coordinate/],
  ['duplicate filename', async (f, m) => { m.tiles[1].colour.file = m.tiles[0].colour.file; await saveManifest(f, m); }, /filename|file name|duplicate/],
  ['escaped file path', async (f, m) => { m.tiles[0].colour.file = '../map.png'; await saveManifest(f, m); }, /path|filename|file name/],
  ['misaligned world coordinate', async (f, m) => { m.tiles[0].worldBounds.x++; await saveManifest(f, m); }, /world.*coordinate|world.*bounds/i],
  ['changed file hash', async (f, m) => { m.tiles[0].colour.sha256 = '0'.repeat(64); await saveManifest(f, m); }, /hash/],
  ['wrong PNG encoding with updated hash', async (f, m) => {
    const p = join(f.out, m.tiles[0].colour.file);
    await sharp({ create: { width: m.tileWidth, height: m.tileHeight, channels: 3, background: 'black' } }).jpeg().toFile(p);
    m.tiles[0].colour.sha256 = hash(await readFile(p)); await saveManifest(f, m);
  }, /PNG/],
  ['wrong tile dimensions with updated hash', async (f, m) => {
    const p = join(f.out, m.tiles[0].colour.file);
    await sharp({ create: { width: m.tileWidth + 1, height: m.tileHeight, channels: 3, background: 'black' } }).png().toFile(p);
    m.tiles[0].colour.sha256 = hash(await readFile(p)); await saveManifest(f, m);
  }, /dimensions/],
  ['wrong mask pixel with updated file hash', async (f, m) => {
    const p = join(f.out, m.tiles[0].mask.file);
    await sharp({ create: { width: m.tileWidth, height: m.tileHeight, channels: 3, background: { r: 127, g: 127, b: 127 } } }).png().toFile(p);
    m.tiles[0].mask.sha256 = hash(await readFile(p)); await saveManifest(f, m);
  }, /binary/],
  ['swapped mask content even when file hashes are updated', async (f, m) => {
    const p = join(f.out, m.tiles[0].mask.file);
    const old = await sharp(p).toColourspace('b-w').raw().toBuffer();
    await sharp(old.map(v => 255 - v), { raw: { width: m.tileWidth, height: m.tileHeight, channels: 1 } }).toColourspace('b-w').png().toFile(p);
    m.tiles[0].mask.sha256 = hash(await readFile(p)); await saveManifest(f, m);
  }, /reassembl|pixel.*hash/i],
]) test(`verify rejects ${name}`, async (t) => {
  const f = await fixture(t);
  exportFixture(f);
  const m = await manifest(f);
  await mutate(f, m);
  rejected(run('verify', '--dir', f.out), pattern);
});

test('rejects unknown command, unknown flags and missing values', () => {
  rejected(run('generate'), /Usage|command/);
  rejected(run('verify', '--dir'), /value|Usage/);
  rejected(run('verify', '--dir', '.', '--unsafe'), /Unknown|unknown/);
});
