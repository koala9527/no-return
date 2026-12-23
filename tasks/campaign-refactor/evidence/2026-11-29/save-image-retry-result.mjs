// Preserve each built-in output exactly. No resizing, cropping, compositing or approval.
import { copyFile, readFile, writeFile, mkdir } from 'node:fs/promises';
import { constants } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve, relative } from 'node:path';
import sharp from 'sharp';

const version = process.argv[2];
if (!/^v\d+$/.test(version ?? '')) throw new Error('Supply version, e.g. v17');
const root = process.cwd();
const evidence = process.argv[3] ?? 'tasks/campaign-refactor/evidence/2026-11-29';
if (!/^tasks\/campaign-refactor\/evidence\/\d{4}-\d{2}-\d{2}$/.test(evidence)) throw new Error('Dated evidence path required');
const request = JSON.parse(await readFile(resolve(root, evidence, `blood-night-${version}-request.json`), 'utf8'));
if (request.version !== version || request.serviceResult !== 'SUCCEEDED') throw new Error('Unexpected request');
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
if (!/^\d{4}-\d{2}-\d{2}$/.test(request.date)) throw new Error('ISO date required');
const directory = `design/validation/ink-maps-2026-11-20/revisions-${request.date}`;
await mkdir(resolve(root, directory), { recursive: true });
const source = `${directory}/01-blood-night-${version}.png`;
await copyFile(request.generatedSource, resolve(root, source), constants.COPYFILE_EXCL);
const generated = await readFile(request.generatedSource);
const bytes = await readFile(resolve(root, source));
if (!generated.equals(bytes)) throw new Error('Output copy differs');
const meta = await sharp(bytes).metadata();
if (meta.format !== 'png' || (meta.pages ?? 1) !== 1) throw new Error('Unexpected format');
const rgb = await sharp(bytes).removeAlpha().toColourspace('srgb').raw().toBuffer();
const inputs = [];
for (const path of request.referenced_image_paths) {
  inputs.push({ path: relative(root, path).replaceAll('\\', '/'), sha256: digest(await readFile(path)) });
}
const result = { ...request, recordedAt: new Date().toISOString(), inputs,
  original: source, source, sha256: digest(bytes), originalSha256: digest(generated),
  originalFormat: meta.format, width: meta.width, height: meta.height, bytes: bytes.length,
  decodedRgbSha256: digest(rgb), pngConversionPixelIdentical: true,
  preservationMethod: 'byte-identical copy; no conversion or resampling',
  highResolutionApproved: false, registrationVerified: false,
  collisionVerified: false, spawnVerified: false, maskVerified: false, runtimeVerified: false };
await writeFile(resolve(root, evidence, `blood-night-${version}-result.json`), JSON.stringify(result, null, 2) + '\n', { flag: 'wx' });
console.log(JSON.stringify({ version, source, sha256: result.sha256, width: meta.width, height: meta.height, bytes: bytes.length }));
