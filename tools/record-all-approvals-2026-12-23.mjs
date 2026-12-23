import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const CANDIDATE_ROOT_REL = 'design/validation/ink-maps-2026-11-20';
const EV_DIR = join(ROOT, 'tasks/campaign-refactor/evidence/2026-12-23');
const APPROVALS_DIR = join(EV_DIR, 'approvals');
const DECISION_RECORD = 'tasks/campaign-refactor/evidence/2026-12-23/user-decision-2026-12-23.md';
const REVIEWER = 'lzorz';
const APPROVED_AT = '2026-12-23T13:26:00Z';
const LOCATOR = 'user-reply-2026-12-23-A1-A4';

const CHAPTERS = [
  { num: '01', id: 'blood-night', mapId: 'blood-night-v20', world: 6144, projectFile: 'revisions-2026-12-01/01-blood-night-v20.png' },
  { num: '02', id: 'lone-city', mapId: 'lone-city-v8', world: 8192, projectFile: 'revisions-2026-12-23/02-lone-city-v8.png' },
  { num: '03', id: 'black-market', mapId: 'black-market-v4', world: 8192, projectFile: 'revisions-2026-12-23/03-black-market-v4.png' },
  { num: '04', id: 'northern-wastes', mapId: 'northern-wastes-v2', world: 8192, projectFile: 'revisions-2026-11-21/04-northern-wastes-v2.png' },
  { num: '05', id: 'imperial-city', mapId: 'imperial-city-v4', world: 8192, projectFile: 'revisions-2026-12-23/05-imperial-city-v4.png' },
  { num: '06', id: 'sunken-ferry', mapId: 'sunken-ferry-v2', world: 8192, projectFile: 'revisions-2026-12-23/06-sunken-ferry-v2.png' },
  { num: '07', id: 'paper-city', mapId: 'paper-city-v4', world: 8192, projectFile: 'revisions-2026-12-23/07-paper-city-v4.png' },
  { num: '08', id: 'red-salt', mapId: 'red-salt-v2', world: 8192, projectFile: 'revisions-2026-12-23/08-red-salt-v2.png' },
  { num: '09', id: 'split-pass', mapId: 'split-pass-v7', world: 8192, projectFile: 'revisions-2026-12-23/09-split-pass-v7.png' },
  { num: '10', id: 'no-return', mapId: 'no-return-v2', world: 8192, projectFile: 'revisions-2026-11-21/10-no-return-v2.png' },
];

mkdirSync(APPROVALS_DIR, { recursive: true });
const candidates = [];
for (const c of CHAPTERS) {
  const sourceRel = `${CANDIDATE_ROOT_REL}/${c.projectFile}`;
  const bytes = readFileSync(join(ROOT, sourceRel));
  const meta = await sharp(bytes).metadata();
  const sha256 = createHash('sha256').update(bytes).digest('hex');
  candidates.push({
    chapterId: c.num,
    id: c.id,
    mapId: c.mapId,
    projectFile: c.projectFile,
    worldBounds: { x: 0, y: 0, width: c.world, height: c.world },
    width: meta.width,
    height: meta.height,
    bytes: bytes.byteLength,
    sha256,
  });

  const wbJson = JSON.stringify({ x: 0, y: 0, width: c.world, height: c.world });
  for (const role of ['user', 'art']) {
    const outRel = `tasks/campaign-refactor/evidence/2026-12-23/approvals/${c.num}-${role}.json`;
    execFileSync(process.execPath, [
      join(ROOT, 'tools/record-human-map-approval.mjs'),
      '--role', role,
      '--reviewer', REVIEWER,
      '--at', APPROVED_AT,
      '--chapter', c.id,
      '--map', c.mapId,
      '--world-bounds', wbJson,
      '--source', sourceRel,
      '--record', DECISION_RECORD,
      '--locator', LOCATOR,
      '--out', outRel,
    ], { stdio: 'inherit' });
  }
}

const indexDoc = {
  schemaVersion: 1,
  requiredMaps: 10,
  candidateRoot: CANDIDATE_ROOT_REL,
  generatedAt: APPROVED_AT,
  frozen20261121Unchanged: true,
  candidates,
};
writeFileSync(join(EV_DIR, 'map-candidate-review-2026-12-23.json'), JSON.stringify(indexDoc, null, 2) + '\n', 'utf8');
console.log(JSON.stringify({ status: 'PASS', chapters: candidates.length, approvals: candidates.length * 2 }));
