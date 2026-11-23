import { createHash } from 'node:crypto';
import { access, mkdir, readFile, readdir, realpath, rm, writeFile } from 'node:fs/promises';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const GRID = 4;
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');
const check = (condition, message) => { if (!condition) throw new Error(message); };
const usage = 'Usage: node tools/map-pipeline.mjs export --map IMAGE --mask MASK.png --config CONFIG.json --out NEW_DIRECTORY\n       node tools/map-pipeline.mjs verify --dir DIRECTORY';

function validateBounds(bounds, label) {
  check(bounds && ['x', 'y', 'width', 'height'].every(k => Number.isSafeInteger(bounds[k])), `${label} must contain safe integer x, y, width, height`);
  check(bounds.width > 0 && bounds.height > 0, `${label} size must be positive`);
  check(Number.isSafeInteger(bounds.x + bounds.width) && Number.isSafeInteger(bounds.y + bounds.height), `${label} exceeds safe integer bounds`);
}

function validateConfig(config) {
  for (const key of ['chapterId', 'mapId']) check(/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(config[key] ?? ''), `${key} must be a lowercase stable ID`);
  validateBounds(config.worldBounds, 'worldBounds');
  check(config.metadata === undefined || (config.metadata !== null && typeof config.metadata === 'object' && !Array.isArray(config.metadata)), 'metadata must be an object');
  const ids = new Set();
  check(config.anchors === undefined || Array.isArray(config.anchors), 'anchors must be an array');
  for (const anchor of config.anchors ?? []) {
    check(typeof anchor?.id === 'string' && anchor.id.length > 0 && !ids.has(anchor.id), 'anchor ID is missing or duplicate');
    ids.add(anchor.id);
    const b = config.worldBounds;
    check(Number.isSafeInteger(anchor.x) && Number.isSafeInteger(anchor.y), `anchor ${anchor.id} must use integer world coordinates`);
    check(anchor.x >= b.x && anchor.x < b.x + b.width && anchor.y >= b.y && anchor.y < b.y + b.height, `anchor ${anchor.id} is outside world bounds`);
  }
}

function dimensions(width, height) {
  check(Number.isSafeInteger(width) && Number.isSafeInteger(height) && width > 0 && height > 0 && width % GRID === 0 && height % GRID === 0, 'Mother image width and height must be positive integers divisible by 4');
}

async function readColour(file, requirePng = false) {
  const bytes = await readFile(file);
  const meta = await sharp(bytes).metadata();
  check(!requirePng || meta.format === 'png', 'colour tile must be PNG');
  check((meta.pages ?? 1) === 1, 'Animated or multipage map is not supported');
  const { data, info } = await sharp(bytes).toColourspace('srgb').ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { bytes, pixels: data, width: info.width, height: info.height, channels: 4, format: meta.format };
}

async function readMask(file) {
  const bytes = await readFile(file);
  const meta = await sharp(bytes).metadata();
  check(meta.format === 'png', 'mask must be PNG (file encoding, not only filename)');
  check((meta.pages ?? 1) === 1, 'Animated or multipage mask is not supported');
  const { data, info } = await sharp(bytes).raw().toBuffer({ resolveWithObject: true });
  const { width, height, channels } = info;
  check([1, 2, 3, 4].includes(channels), 'mask must use neutral grayscale channels');
  const pixels = Buffer.alloc(width * height);
  const colourChannels = channels <= 2 ? 1 : 3;
  for (let i = 0; i < pixels.length; i++) {
    const p = i * channels;
    if (channels === 2 || channels === 4) check(data[p + channels - 1] === 255, `mask contains a transparent alpha pixel at ${i}`);
    const value = data[p];
    check(value === 0 || value === 255, `mask must be binary 0/255; pixel ${i} is ${value}`);
    for (let c = 1; c < colourChannels; c++) check(data[p + c] === value, `mask must contain neutral binary pixels; pixel ${i} is coloured`);
    pixels[i] = value;
  }
  return { bytes, pixels, width, height, channels: 1 };
}

function tileWorld(bounds, row, col) {
  return { x: bounds.x + col * bounds.width / GRID, y: bounds.y + row * bounds.height / GRID, width: bounds.width / GRID, height: bounds.height / GRID };
}

function tileName(row, col) { return `r${String(row).padStart(2, '0')}-c${String(col).padStart(2, '0')}.png`; }

function sourceInfo(image) {
  return { sha256: hash(image.bytes), pixelSha256: hash(image.pixels), width: image.width, height: image.height };
}

async function exists(file) {
  try { await access(file); return true; } catch (error) { if (error.code === 'ENOENT') return false; throw error; }
}

export async function exportMap({ map, mask, config: configFile, out }) {
  out = resolve(out);
  check(!(await exists(out)), `Output directory already exists: ${out}`);
  const config = JSON.parse(await readFile(configFile, 'utf8'));
  validateConfig(config);
  const colour = await readColour(map);
  dimensions(colour.width, colour.height);
  const binary = await readMask(mask);
  check(colour.width === binary.width && colour.height === binary.height, 'Map and mask must have the same dimensions');
  const manifest = {
    schemaVersion: 1, chapterId: config.chapterId, mapId: config.mapId,
    worldBounds: config.worldBounds, anchors: config.anchors ?? [],
    columns: GRID, rows: GRID, width: colour.width, height: colour.height,
    tileWidth: colour.width / GRID, tileHeight: colour.height / GRID,
    inputResolution: { width: colour.width, height: colour.height },
    processing: { operation: 'lossless-crop-only', resized: false },
    metadata: config.metadata ?? { purpose: 'native-validation', upscaleStatus: 'not-upscaled-by-this-tool' },
    maskMeaning: { black: 'base-map', white: 'depth-sorted-foreground-candidate' },
    sources: { map: sourceInfo(colour), mask: sourceInfo(binary) }, tiles: [],
  };
  // Create exclusively after all input validation. Cleanup only this call's newly created directory.
  await mkdir(out);
  try {
    await mkdir(join(out, 'colour'));
    await mkdir(join(out, 'mask'));
    for (let row = 0; row < GRID; row++) for (let col = 0; col < GRID; col++) {
      const tile = { row, col, worldBounds: tileWorld(config.worldBounds, row, col) };
      const region = { left: col * manifest.tileWidth, top: row * manifest.tileHeight, width: manifest.tileWidth, height: manifest.tileHeight };
      for (const [kind, source] of [['colour', colour], ['mask', binary]]) {
        const file = `${kind}/${tileName(row, col)}`;
        let image = sharp(source.pixels, { raw: { width: source.width, height: source.height, channels: source.channels } }).extract(region);
        if (kind === 'mask') image = image.toColourspace('b-w');
        const encoded = await image.png().toBuffer();
        await writeFile(join(out, file), encoded, { flag: 'wx' });
        tile[kind] = { file, sha256: hash(encoded) };
      }
      manifest.tiles.push(tile);
    }
    await writeFile(join(out, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n', { flag: 'wx' });
    await verifyMap(out);
    return manifest;
  } catch (error) {
    await rm(out, { recursive: true, force: true });
    throw error;
  }
}

async function containedFile(root, file) {
  check(typeof file === 'string' && !file.includes('\\') && !isAbsolute(file) && !file.split('/').includes('..'), 'Unsafe tile file path');
  const absolute = await realpath(join(root, file));
  const rel = relative(root, absolute);
  check(rel !== '..' && !rel.startsWith('..' + sep) && !isAbsolute(rel), 'Tile path escapes export directory');
  return absolute;
}

function copyTile(pixels, destination, channels, width, tileWidth, tileHeight, row, col) {
  for (let y = 0; y < tileHeight; y++) {
    const from = y * tileWidth * channels;
    const to = ((row * tileHeight + y) * width + col * tileWidth) * channels;
    pixels.copy(destination, to, from, from + tileWidth * channels);
  }
}

export async function verifyMap(directory) {
  const root = await realpath(resolve(directory));
  const manifest = JSON.parse(await readFile(join(root, 'manifest.json'), 'utf8'));
  validateConfig(manifest);
  const rootEntries = await readdir(root);
  check(rootEntries.length === 3 && ['manifest.json', 'colour', 'mask'].every(name => rootEntries.includes(name)), 'Export directory must contain exactly manifest.json, colour and mask; unexpected output file');
  check(manifest.schemaVersion === 1, 'Unsupported manifest schemaVersion');
  dimensions(manifest.width, manifest.height);
  check(manifest.inputResolution?.width === manifest.width && manifest.inputResolution?.height === manifest.height, 'Native inputResolution does not match manifest');
  check(manifest.processing?.operation === 'lossless-crop-only' && manifest.processing?.resized === false, 'Invalid crop-only processing metadata');
  check(manifest.rows === GRID && manifest.columns === GRID && manifest.tileWidth === manifest.width / GRID && manifest.tileHeight === manifest.height / GRID, 'Grid must be exactly 4x4 with matching tile dimensions');
  check(Array.isArray(manifest.tiles) && manifest.tiles.length === GRID * GRID, 'Manifest must contain exactly 16 tile pairs');
  check(Object.keys(manifest.maskMeaning ?? {}).length === 2 && manifest.maskMeaning.black === 'base-map' && manifest.maskMeaning.white === 'depth-sorted-foreground-candidate', 'Invalid maskMeaning');
  for (const kind of ['map', 'mask']) {
    const source = manifest.sources?.[kind];
    check(source && /^[0-9a-f]{64}$/.test(source.sha256) && /^[0-9a-f]{64}$/.test(source.pixelSha256), `Missing or invalid ${kind} source hash`);
    check(source.width === manifest.width && source.height === manifest.height, `${kind} source dimensions do not match manifest`);
  }
  for (const kind of ['colour', 'mask']) {
    const entries = await readdir(join(root, kind), { withFileTypes: true });
    const expected = new Set(Array.from({ length: 16 }, (_, i) => tileName(Math.floor(i / GRID), i % GRID)));
    check(entries.length === 16 && entries.every(e => e.isFile() && expected.has(e.name)), `${kind} directory must contain exactly 16 expected PNG files; unexpected or missing tile`);
  }
  const seen = new Set();
  const files = new Set();
  const reconstructed = { colour: Buffer.alloc(manifest.width * manifest.height * 4), mask: Buffer.alloc(manifest.width * manifest.height) };
  for (const tile of manifest.tiles) {
    check(Number.isInteger(tile.row) && tile.row >= 0 && tile.row < GRID && Number.isInteger(tile.col) && tile.col >= 0 && tile.col < GRID, 'Invalid tile coordinate');
    const coordinate = `${tile.row},${tile.col}`;
    check(!seen.has(coordinate), `Duplicate tile coordinate ${coordinate}`);
    seen.add(coordinate);
    const bounds = tileWorld(manifest.worldBounds, tile.row, tile.col);
    check(tile.worldBounds && ['x', 'y', 'width', 'height'].every(k => tile.worldBounds[k] === bounds[k]), `Invalid tile world bounds for ${coordinate}`);
    for (const kind of ['colour', 'mask']) {
      const item = tile[kind];
      check(item && !files.has(item.file), 'Duplicate or missing tile filename');
      files.add(item.file);
      check(item.file === `${kind}/${tileName(tile.row, tile.col)}`, `Invalid tile filename/path for ${coordinate}`);
      const file = await containedFile(root, item.file);
      const image = kind === 'colour' ? await readColour(file, true) : await readMask(file);
      check(hash(image.bytes) === item.sha256, `File hash mismatch: ${item.file}`);
      check(image.width === manifest.tileWidth && image.height === manifest.tileHeight, `Wrong tile dimensions: ${item.file}`);
      copyTile(image.pixels, reconstructed[kind], image.channels, manifest.width, manifest.tileWidth, manifest.tileHeight, tile.row, tile.col);
    }
  }
  check(hash(reconstructed.colour) === manifest.sources.map.pixelSha256, 'Colour reassembly pixel hash mismatch');
  check(hash(reconstructed.mask) === manifest.sources.mask.pixelSha256, 'Mask reassembly pixel hash mismatch');
  return { chapterId: manifest.chapterId, width: manifest.width, height: manifest.height, tiles: 32 };
}

function parseArgs(args) {
  const command = args.shift();
  check(command === 'export' || command === 'verify', usage);
  const expected = command === 'export' ? ['map', 'mask', 'config', 'out'] : ['dir'];
  const values = {};
  for (let i = 0; i < args.length; i += 2) {
    const key = args[i].startsWith('--') ? args[i].slice(2) : '';
    check(expected.includes(key) && values[key] === undefined, `Unknown or duplicate argument: ${args[i]}`);
    check(args[i + 1] && !args[i + 1].startsWith('--'), `Missing value for ${args[i]}`);
    values[key] = args[i + 1];
  }
  check(expected.every(key => values[key]), usage);
  return { command, values };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const { command, values } = parseArgs(process.argv.slice(2));
    if (command === 'export') {
      const manifest = await exportMap(values);
      console.log(`EXPORTED 16 colour + 16 mask PNG tiles: ${manifest.chapterId} ${manifest.width}x${manifest.height}`);
      console.log(`VERIFIED exact reassembly, binary masks and world coordinates: ${resolve(values.out)}`);
    } else {
      const result = await verifyMap(values.dir);
      console.log(`VERIFIED 16 colour + 16 mask PNG tiles: ${result.chapterId} ${result.width}x${result.height}; exact reassembly, binary masks and world coordinates`);
    }
  } catch (error) {
    console.error(`ERROR: ${error.message}`);
    process.exitCode = 1;
  }
}
