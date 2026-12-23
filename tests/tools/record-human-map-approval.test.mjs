import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { buildHumanApprovalRecord } from '../../tools/record-human-map-approval.mjs';

async function makeTempRepo(t) {
  const root = await mkdtemp(join(tmpdir(), 'no-return-approval-'));
  t.after(async () => rm(root, { recursive: true, force: true }));
  await mkdir(join(root, 'maps'), { recursive: true });
  await writeFile(join(root, 'maps/01.png'), Buffer.from('fake-png-bytes'));
  await writeFile(join(root, 'decision.md'), 'Approved by owner in review thread.');
  return root;
}

test('builds valid campaign-approval JSON for a real human decision', async (t) => {
  const root = await makeTempRepo(t);
  const record = await buildHumanApprovalRecord({
    root,
    role: 'user',
    reviewerId: 'lzorz',
    approvedAt: '2026-12-23T09:00:00Z',
    chapterId: 'blood-night',
    mapId: 'blood-night-v20',
    worldBounds: { x: 0, y: 0, width: 6144, height: 6144 },
    sourcePath: 'maps/01.png',
    decisionRecordPath: 'decision.md',
    locator: 'chat-2026-12-23',
  });
  assert.equal(record.schemaVersion, 1);
  assert.equal(record.kind, 'campaign-approval');
  assert.equal(record.status, 'approved');
  assert.equal(record.role, 'user');
  assert.deepEqual(record.reviewer, { type: 'human', id: 'lzorz' });
  assert.equal(record.origin.kind, 'user-message');
  assert.match(record.binding.sourceSha256, /^[0-9a-f]{64}$/);
  assert.match(record.origin.record.sha256, /^[0-9a-f]{64}$/);
});

test('rejects agent, AI, pending, and placeholder reviewer IDs', async (t) => {
  const root = await makeTempRepo(t);
  for (const badId of ['', '   ', 'pending', 'todo', 'agent', 'codex', 'agent-reviewer', 'ai', 'synthetic-user']) {
    await assert.rejects(
      () => buildHumanApprovalRecord({
        root,
        role: 'art',
        reviewerId: badId,
        approvedAt: '2026-12-23T09:00:00Z',
        chapterId: 'blood-night',
        mapId: 'blood-night-v20',
        worldBounds: { x: 0, y: 0, width: 6144, height: 6144 },
        sourcePath: 'maps/01.png',
        decisionRecordPath: 'decision.md',
        locator: 'review-thread',
      }),
      /reviewer ID/i,
    );
  }
});

test('rejects future timestamps and paths escaping repository root', async (t) => {
  const root = await makeTempRepo(t);
  await assert.rejects(() => buildHumanApprovalRecord({
    root, role: 'user', reviewerId: 'lzorz', approvedAt: '2099-01-01T00:00:00Z',
    chapterId: 'blood-night', mapId: 'blood-night-v20',
    worldBounds: { x: 0, y: 0, width: 6144, height: 6144 },
    sourcePath: 'maps/01.png', decisionRecordPath: 'decision.md', locator: 'chat',
  }), /future/i);

  await assert.rejects(() => buildHumanApprovalRecord({
    root, role: 'user', reviewerId: 'lzorz', approvedAt: '2026-12-23T09:00:00Z',
    chapterId: 'blood-night', mapId: 'blood-night-v20',
    worldBounds: { x: 0, y: 0, width: 6144, height: 6144 },
    sourcePath: '../outside.png', decisionRecordPath: 'decision.md', locator: 'chat',
  }), /inside repository/i);
});
