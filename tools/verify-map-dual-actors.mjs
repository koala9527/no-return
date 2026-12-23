import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { openBrowser, delay } from './lib/browser-cdp.mjs';
import { createAcceptanceOutput, closeAcceptanceBrowsers } from './lib/headless-runtime.mjs';

// Real input only; read-only snapshots. This observes candidate rendering, not M04 production.
const url = new URL(process.env.ACCEPTANCE_URL ?? 'http://127.0.0.1:4179/');
url.searchParams.set('campaignTileLab', '1');
const output = await createAcceptanceOutput('map-dual-actors');
const report = { classification: 'candidate dual-actor rendering; not production acceptance',
  scope: 'real keyboard input and actual display depths; screenshots retained, no automated pixel-visibility proof',
  status: 'RUNNING', startedAt: new Date().toISOString(), url: url.href, checks: [], screenshots: [], diagnostics: [], launches: [] };
const browsers = [];
const sourcePaths = ['src/scenes/campaign-map-tile-lab-scene.ts', 'src/gameplay/level/campaign-occlusion.ts',
  'tools/verify-map-dual-actors.mjs', 'design/validation/ink-maps-2026-11-20/chapter-one-layout.json',
  'design/validation/ink-maps-2026-11-20/candidates-2026-11-21/chapter-one-4096-tiles/manifest.json'];
const sourceHashes = async () => Promise.all(sourcePaths.map(async path => ({ path,
  sha256: createHash('sha256').update(await readFile(new URL(`../${path}`, import.meta.url))).digest('hex') })));
const snapshot = browser => browser.read('window.__CAMPAIGN_MAP_TILE_LAB__?.snapshot() ?? null');
const check = (name, actual) => { report.checks.push({ name, result: 'PASS', actual }); console.log(`PASS ${name}`); };
const capture = async (browser, name) => { const path = join(output, `${name}.png`); await browser.capture(path); report.screenshots.push(path); };

async function walkTo(browser, actorId, target) {
  const deadline = Date.now() + 30000;
  let state;
  while (Date.now() < deadline) {
    state = await snapshot(browser);
    assert.equal(state.activeActorId, actorId);
    const position = state[actorId].position;
    const dx = target.x - position.x, dy = target.y - position.y;
    if (Math.hypot(dx, dy) <= 15) return state;
    const horizontal = Math.abs(dx) > Math.abs(dy);
    const code = horizontal ? (dx > 0 ? 'ArrowRight' : 'ArrowLeft') : (dy > 0 ? 'ArrowDown' : 'ArrowUp');
    await browser.tap(code, Math.max(55, Math.min(400, Math.abs(horizontal ? dx : dy) / 260 * 880)));
    await delay(50);
  }
  throw new Error(`Actual input stalled for ${actorId}: ${JSON.stringify({ target, state })}`);
}

async function switchActor(browser) {
  const params = { code: 'Tab', key: 'Tab', windowsVirtualKeyCode: 9, nativeVirtualKeyCode: 9 };
  await browser.send('Input.dispatchKeyEvent', { ...params, type: 'keyDown' });
  await delay(80);
  await browser.send('Input.dispatchKeyEvent', { ...params, type: 'keyUp' });
  await delay(80);
  return snapshot(browser);
}

function assertActorOrder(state) {
  assert.equal(state.depthOrder.filter(e => e.kind === 'actor').length, 2);
  for (const actorId of ['player', 'companion']) {
    assert.equal(state.depthOrder.find(e => e.actorId === actorId)?.depth, state[actorId].depth,
      `${actorId} depth plan must match the actual sprite depth`);
  }
  const expected = Math.sign(state.player.feetWorldY - state.companion.feetWorldY);
  assert.notEqual(expected, 0, 'this traversal check requires actors at distinct Y coordinates');
  assert.equal(Math.sign(state.player.depth - state.companion.depth), expected);
}

function assertRoofSide(state, actorId, group, side) {
  const actor = state[actorId];
  const layers = state.fragments.filter(e => e.groupId === group.id);
  assert(layers.length > 0);
  for (const layer of layers) {
    const entry = state.depthOrder.find(e => e.kind === 'foreground' && e.groupId === layer.groupId
      && e.row === layer.row && e.col === layer.col);
    assert.equal(entry?.depth, layer.depth, 'foreground depth plan must match the actual image depth');
  }
  if (side === 'front') {
    assert(actor.feetWorldY > group.depthAnchorY);
    assert(actor.depth > Math.max(...layers.map(e => e.depth)));
  } else {
    assert(actor.feetWorldY < group.depthAnchorY);
    assert(actor.depth < Math.min(...layers.map(e => e.depth)));
  }
}

try {
  report.localSourceHashes = await sourceHashes();
  const browser = await openBrowser(url.href); browsers.push(browser); report.launches.push(browser.launchInfo);
  let state;
  const deadline = Date.now() + 20000;
  do {
    state = await snapshot(browser);
    if (state?.failed) throw new Error(state.failed);
    if (!state?.ready) await delay(50);
  } while (!state?.ready && Date.now() < deadline);
  assert(state?.ready, 'candidate scene did not become ready');
  assert.equal(state.candidateOnly, true);
  assert.equal(state.collisionRegistered, false);
  assert.equal(state.productionSpawnAnchor, false);
  assert.equal(state.activeActorId, 'player');
  assert.equal(state.companion.role, 'independent-rendering-probe-not-production-npc');
  const group = state.groups.find(g => g.id === 'south-gate-front-roof');
  assert(group?.present);
  const x = state.companion.position.x;
  const fixedCompanion = { ...state.companion.position };
  check('two independent sprites are registered without production or NPC claims', {
    player: state.player, companion: state.companion, group, candidateOnly: state.candidateOnly,
  });

  state = await walkTo(browser, 'player', { x, y: group.depthAnchorY + 65 });
  assert.deepEqual(state.companion.position, fixedCompanion);
  assertRoofSide(state, 'player', group, 'front');
  assertRoofSide(state, 'companion', group, 'front');
  assertActorOrder(state);
  await capture(browser, '01-both-front');
  check('player moves independently while both actors sort in front of the roof', { player: state.player, companion: state.companion });

  state = await walkTo(browser, 'player', { x, y: group.depthAnchorY - 220 });
  assert.deepEqual(state.companion.position, fixedCompanion);
  assertRoofSide(state, 'player', group, 'behind');
  assertRoofSide(state, 'companion', group, 'front');
  assertActorOrder(state);
  const fixedPlayer = { ...state.player.position };
  await capture(browser, '02-player-behind-companion-front');
  check('rear actor sorts before the roof while front actor retains later display depth', { player: state.player, companion: state.companion });

  state = await switchActor(browser);
  assert.equal(state.activeActorId, 'companion');
  state = await walkTo(browser, 'companion', { x, y: group.depthAnchorY - 110 });
  assert.deepEqual(state.player.position, fixedPlayer);
  assertRoofSide(state, 'player', group, 'behind');
  assertRoofSide(state, 'companion', group, 'behind');
  assertActorOrder(state);
  check('Tab switches real keyboard control and the companion crosses behind the same roof', { player: state.player, companion: state.companion });

  state = await walkTo(browser, 'companion', { x, y: fixedPlayer.y - 65 });
  assert.deepEqual(state.player.position, fixedPlayer);
  assert(state.companion.feetWorldY < state.player.feetWorldY);
  assertActorOrder(state);
  await capture(browser, '03-companion-behind-player');
  check('actor-to-actor order reverses as the companion walks past the stationary player', { player: state.player, companion: state.companion });

  state = await walkTo(browser, 'companion', fixedCompanion);
  assert.deepEqual(state.player.position, fixedPlayer);
  assertRoofSide(state, 'player', group, 'behind');
  assertRoofSide(state, 'companion', group, 'front');
  assertActorOrder(state);
  await capture(browser, '04-companion-returned-front');
  check('reverse companion traversal restores independent front and rear roof layers', { player: state.player, companion: state.companion });

  state = await switchActor(browser);
  assert.equal(state.activeActorId, 'player');
  const restingCompanion = { ...state.companion.position };
  state = await walkTo(browser, 'player', { x, y: restingCompanion.y + 65 });
  assert.deepEqual(state.companion.position, restingCompanion);
  assertRoofSide(state, 'player', group, 'front');
  assertRoofSide(state, 'companion', group, 'front');
  assertActorOrder(state);
  await capture(browser, '05-player-returned-front');
  check('reverse player traversal restores front-side order and overtakes the companion', { player: state.player, companion: state.companion });
  report.diagnostics = [...browser.errors];
  assert.deepEqual(report.diagnostics, []);
  assert.deepEqual(await sourceHashes(), report.localSourceHashes, 'local test sources changed during the run');
  report.localSourcesUnchangedDuringRun = true;
  check('isolated browser diagnostics are empty', []);
  report.status = 'PASS';
} catch (error) {
  report.status = 'FAIL'; report.error = error.stack ?? String(error); process.exitCode = 1;
  if (error.launchInfo) report.launches.push(error.launchInfo);
  report.diagnostics = browsers.flatMap(b => b.errors); console.error(report.error);
} finally {
  await closeAcceptanceBrowsers(browsers, report);
  report.finishedAt = new Date().toISOString();
  await writeFile(join(output, 'browser-verification.json'), JSON.stringify(report, null, 2) + '\n');
}
console.log(`${report.status}: ${report.checks.length} candidate dual-actor checks; ${output}`);
