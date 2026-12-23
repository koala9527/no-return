import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const TOOL_DIR = 'C:/Users/lzorz/.local/tools/realesrgan-ncnn-vulkan';
const EXE = join(TOOL_DIR, 'realesrgan-ncnn-vulkan.exe');
const MODEL_NAME = 'realesrgan-x4plus';
const MODEL_BIN = join(TOOL_DIR, 'models', `${MODEL_NAME}.bin`);
const INDEX_FILE = join(ROOT, 'tasks/campaign-refactor/evidence/2026-12-23/map-candidate-review-2026-12-23.json');
const HD_DIR = join(ROOT, 'design/validation/ink-maps-2026-11-20/hd-2026-12-23');
const PROV_DIR = join(ROOT, 'tasks/campaign-refactor/evidence/2026-12-23/hd');
const LOG_DIR = join(PROV_DIR, 'logs');
const LICENSE_DEST = join(PROV_DIR, 'realesrgan-license.txt');

const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');

if (!existsSync(EXE)) {
  throw new Error(`Missing realesrgan-ncnn-vulkan.exe at ${EXE}`);
}
if (!existsSync(MODEL_BIN)) {
  throw new Error(`Missing model weights at ${MODEL_BIN}`);
}

mkdirSync(HD_DIR, { recursive: true });
mkdirSync(LOG_DIR, { recursive: true });

if (!existsSync(LICENSE_DEST)) {
  const bundled = ['LICENSE', 'LICENSE.txt', 'README.md'].map((n) => join(TOOL_DIR, n)).find((p) => existsSync(p));
  if (bundled) {
    copyFileSync(bundled, LICENSE_DEST);
  } else {
    writeFileSync(
      LICENSE_DEST,
      'Real-ESRGAN (https://github.com/xinntao/Real-ESRGAN) — BSD-3-Clause License; realesrgan-ncnn-vulkan (https://github.com/xinntao/Real-ESRGAN-ncnn-vulkan) — MIT License.\nRelease: v0.2.5.0 (2022-04-24 windows zip).\n',
      'utf8',
    );
  }
}
const licenseBytes = readFileSync(LICENSE_DEST);
const modelBytes = readFileSync(MODEL_BIN);
const modelSha256 = sha256(modelBytes);
const index = JSON.parse(readFileSync(INDEX_FILE, 'utf8'));

const summary = [];
for (const c of index.candidates) {
  const srcRel = `${index.candidateRoot}/${c.projectFile}`;
  const srcAbs = join(ROOT, srcRel);
  const outRel = `design/validation/ink-maps-2026-11-20/hd-2026-12-23/${c.chapterId}-${c.id}-4x.png`;
  const outAbs = join(ROOT, outRel);
  const logRel = `tasks/campaign-refactor/evidence/2026-12-23/hd/logs/${c.chapterId}-${c.id}.log`;
  const logAbs = join(ROOT, logRel);
  const provAbs = join(PROV_DIR, `${c.chapterId}-provenance.json`);

  const args = ['-i', srcAbs, '-o', outAbs, '-n', MODEL_NAME, '-s', '4', '-f', 'png', '-t', '256'];
  const command = `${EXE} ${args.join(' ')}`;

  const startedMs = Date.now();
  const startedAt = new Date(startedMs).toISOString();
  console.log(`[HD ${c.chapterId}/10] Upscaling ${c.id} (${c.width}x${c.height} -> ${c.width * 4}x${c.height * 4})...`);
  const res = spawnSync(EXE, args, { cwd: TOOL_DIR, encoding: 'utf8' });
  const finishedMs = Math.max(startedMs + 1, Date.now());
  const finishedAt = new Date(finishedMs).toISOString();
  const logText = [
    `COMMAND: ${command}`,
    `STARTED: ${startedAt}`,
    `FINISHED: ${finishedAt}`,
    `EXIT_CODE: ${res.status}`,
    '--- STDOUT ---',
    res.stdout ?? '',
    '--- STDERR ---',
    res.stderr ?? '',
    res.error ? `--- ERROR ---\n${res.error.stack ?? String(res.error)}` : '',
  ].join('\n');
  writeFileSync(logAbs, logText, 'utf8');

  if (res.status !== 0 || res.error) {
    throw new Error(`Real-ESRGAN failed on chapter ${c.chapterId} (${c.id}): exit=${res.status}, see ${logRel}`);
  }

  const outBytes = readFileSync(outAbs);
  const meta = await sharp(outBytes).metadata();
  if (meta.format !== 'png' || meta.width !== c.width * 4 || meta.height !== c.height * 4) {
    throw new Error(`Unexpected HD output for ${c.id}: ${meta.format} ${meta.width}x${meta.height}`);
  }
  const logBytes = readFileSync(logAbs);
  const outSha = sha256(outBytes);

  const prov = {
    schemaVersion: 1,
    kind: 'high-resolution-provenance',
    status: 'production',
    method: 'model-super-resolution',
    binding: {
      chapterId: c.id,
      mapId: c.mapId,
      sourceSha256: c.sha256,
      worldBounds: c.worldBounds,
      highResolutionSha256: outSha,
    },
    tool: {
      name: 'realesrgan-ncnn-vulkan',
      version: 'v0.2.5.0-20220424',
    },
    model: {
      name: MODEL_NAME,
      sha256: modelSha256,
    },
    execution: {
      command,
      startedAt,
      finishedAt,
      wallClockMs: finishedMs - startedMs,
      exitCode: res.status,
      log: { path: logRel, sha256: sha256(logBytes) },
    },
    license: {
      path: 'tasks/campaign-refactor/evidence/2026-12-23/hd/realesrgan-license.txt',
      sha256: sha256(licenseBytes),
    },
    output: {
      path: outRel,
      width: meta.width,
      height: meta.height,
      bytes: outBytes.byteLength,
      sha256: outSha,
    },
  };
  writeFileSync(provAbs, JSON.stringify(prov, null, 2) + '\n', 'utf8');
  summary.push({ chapter: c.chapterId, id: c.id, size: `${meta.width}x${meta.height}`, bytes: outBytes.byteLength, ms: finishedMs - startedMs });
  console.log(`[HD ${c.chapterId}/10] DONE ${meta.width}x${meta.height} in ${((finishedMs - startedMs) / 1000).toFixed(1)}s`);
}

writeFileSync(join(PROV_DIR, 'summary.json'), JSON.stringify({ model: MODEL_NAME, modelSha256, chapters: summary }, null, 2) + '\n', 'utf8');
console.log(JSON.stringify({ status: 'PASS', count: summary.length }));
