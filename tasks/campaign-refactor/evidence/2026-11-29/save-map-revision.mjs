import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir, copyFile, constants } from 'node:fs/promises';
import { resolve, relative } from 'node:path';
import { createHash } from 'node:crypto';
import sharp from 'sharp';

// Preservation only: no drawing, resizing, cropping or promotion to production.
const [requestPath] = process.argv.slice(2);
assert(requestPath?.endsWith('-request.json'));
const request = JSON.parse(await readFile(requestPath, 'utf8'));
assert.equal(request.serviceResult, 'SUCCEEDED');
assert(/^\d{2}-[a-z-]+-v[1-9]\d*$/.test(request.outputStem));
assert(/^\d{4}-\d{2}-\d{2}$/.test(request.date));
const outputRoot = resolve(`design/validation/ink-maps-2026-11-20/revisions-${request.date}`);
await mkdir(outputRoot, { recursive: true });
const bytes = await readFile(request.generatedSource);
const meta = await sharp(bytes).metadata();
assert(['png', 'jpeg'].includes(meta.format));
const original = resolve(outputRoot, `${request.outputStem}.${meta.format}`);
const png = resolve(outputRoot, `${request.outputStem}.png`);
await copyFile(request.generatedSource, original, constants.COPYFILE_EXCL);
if (meta.format !== 'png') await writeFile(png, await sharp(bytes).png().toBuffer(), { flag: 'wx' });
const hash = b => createHash('sha256').update(b).digest('hex');
const pngBytes = await readFile(png);
const decode = b => sharp(b).toColourspace('srgb').removeAlpha().raw().toBuffer();
const pixels = await decode(bytes);
assert(pixels.equals(await decode(pngBytes)));
const rel = p => relative(process.cwd(), p).replaceAll('\\', '/');
const inputs = await Promise.all(request.referenced_image_paths.map(async path => ({ path: rel(path), sha256: hash(await readFile(path)) })));
const result = { ...request, recordedAt: new Date().toISOString(), inputs,
  original: rel(original), source: rel(png), sha256: hash(pngBytes), originalSha256: hash(bytes), originalFormat: meta.format,
  width: meta.width, height: meta.height, decodedRgbSha256: hash(pixels), pngConversionPixelIdentical: true,
  highResolutionApproved: false, collisionVerified: false, maskVerified: false, productionApproved: false };
const resultPath = requestPath.replace(/-request\.json$/, '-result.json');
await writeFile(resultPath, JSON.stringify(result, null, 2) + '\n', { flag: 'wx' });
console.log(JSON.stringify({ resultPath, source: result.source, sha256: result.sha256, width: meta.width, height: meta.height, format: meta.format }));
