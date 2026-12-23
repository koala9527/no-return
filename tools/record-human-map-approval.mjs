import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const FORBIDDEN_REVIEWER_IDS = /^(?:pending|todo|tbd|unknown|agent|codex|ai|bot|assistant|auto|system|synthetic|mock|待定|待审批)$/i;
const DEFAULT_SCOPES = ['source-style', 'world-layout'];
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');

function assertRealHumanId(reviewerId) {
  if (typeof reviewerId !== 'string' || !reviewerId.trim()) {
    throw new Error('Reviewer ID is required and must identify a real human reviewer.');
  }
  const clean = reviewerId.trim();
  if (FORBIDDEN_REVIEWER_IDS.test(clean) || /^(?:agent|codex|synthetic|mock|auto)[-_]/i.test(clean)) {
    throw new Error(`Refusing non-human or placeholder reviewer ID: ${clean}`);
  }
  return clean;
}

function assertIsoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?(?:Z|[+-]\d\d:\d\d)$/.test(value) || !Number.isFinite(Date.parse(value))) {
    throw new Error(`Invalid ISO-8601 approvedAt timestamp: ${value}`);
  }
  if (Date.parse(value) > Date.now() + 60_000) {
    throw new Error(`Approval timestamp cannot be in the future: ${value}`);
  }
  return value;
}

function safeRelPath(root, targetPath) {
  const abs = resolve(root, targetPath);
  const rel = relative(root, abs);
  if (!rel || rel === '..' || rel.startsWith(`..${sep}`) || isAbsolute(rel)) {
    throw new Error(`Path must be inside repository root: ${targetPath}`);
  }
  return { abs, rel: rel.replaceAll('\\', '/') };
}

/**
 * 将真实人类审阅决定转换为符合 `campaign-production-gate.mjs` 契约的 `campaign-approval` 记录。
 * 绝不伪造审批，拒绝空值、占位符或 Agent/AI 署名。
 */
export async function buildHumanApprovalRecord({
  root = ROOT,
  role,
  reviewerId,
  approvedAt,
  chapterId,
  mapId,
  worldBounds,
  sourcePath,
  decisionRecordPath,
  locator,
  scopes = DEFAULT_SCOPES,
}) {
  if (role !== 'user' && role !== 'art') throw new Error(`role must be 'user' or 'art', got: ${role}`);
  const humanId = assertRealHumanId(reviewerId);
  const timestamp = assertIsoDate(approvedAt);
  if (!chapterId || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(chapterId)) throw new Error(`Invalid chapterId: ${chapterId}`);
  if (!mapId || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(mapId)) throw new Error(`Invalid mapId: ${mapId}`);
  if (!worldBounds || !['x', 'y', 'width', 'height'].every(k => Number.isSafeInteger(worldBounds[k]))
    || worldBounds.width <= 0 || worldBounds.height <= 0) {
    throw new Error('worldBounds must contain safe integer x, y, width > 0, height > 0');
  }
  if (typeof locator !== 'string' || !locator.trim() || FORBIDDEN_REVIEWER_IDS.test(locator.trim())) {
    throw new Error('origin.locator must cite the real human decision location.');
  }
  if (!Array.isArray(scopes) || scopes.length === 0 || scopes.some(s => typeof s !== 'string' || !s.trim())) {
    throw new Error('scopes must be a nonempty array of scope strings.');
  }

  const src = safeRelPath(root, sourcePath);
  const rec = safeRelPath(root, decisionRecordPath);
  const srcBytes = await readFile(src.abs);
  const recBytes = await readFile(rec.abs);
  if (srcBytes.length === 0 || recBytes.length === 0) throw new Error('Source image and decision record must be nonempty.');

  return {
    schemaVersion: 1,
    kind: 'campaign-approval',
    status: 'approved',
    role,
    reviewer: { type: 'human', id: humanId },
    approvedAt: timestamp,
    scopes: [...new Set(scopes)],
    binding: {
      chapterId,
      mapId,
      worldBounds: { x: worldBounds.x, y: worldBounds.y, width: worldBounds.width, height: worldBounds.height },
      sourceSha256: sha256(srcBytes),
    },
    origin: {
      kind: role === 'user' ? 'user-message' : 'art-review',
      locator: locator.trim(),
      record: { path: rec.rel, sha256: sha256(recBytes) },
    },
  };
}

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i += 2) {
    const key = argv[i];
    const value = argv[i + 1];
    if (!key?.startsWith('--') || value === undefined) throw new Error(`Invalid CLI flag: ${key}`);
    out[key.slice(2)] = value;
  }
  return out;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = parseArgs(process.argv.slice(2));
  if (!args.out || !args['world-bounds']) {
    console.error('Usage: node tools/record-human-map-approval.mjs --role user|art --reviewer ID --at ISO --chapter ID --map ID --world-bounds JSON --source REL_PATH --record REL_PATH --locator TEXT --out REL_PATH [--scopes a,b]');
    process.exit(2);
  }
  const approval = await buildHumanApprovalRecord({
    root: args.root ? resolve(args.root) : ROOT,
    role: args.role,
    reviewerId: args.reviewer,
    approvedAt: args.at,
    chapterId: args.chapter,
    mapId: args.map,
    worldBounds: JSON.parse(args['world-bounds']),
    sourcePath: args.source,
    decisionRecordPath: args.record,
    locator: args.locator,
    scopes: args.scopes ? args.scopes.split(',').map(s => s.trim()) : DEFAULT_SCOPES,
  });
  const outPath = resolve(args.root ? resolve(args.root) : ROOT, args.out);
  await mkdir(dirname(outPath), { recursive: true });
  await writeFile(outPath, JSON.stringify(approval, null, 2) + '\n', 'utf8');
  console.log(JSON.stringify({ status: 'WROTE_APPROVAL', out: args.out, role: approval.role, binding: approval.binding }));
}
