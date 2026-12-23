import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { openBrowser, delay } from './lib/browser-cdp.mjs';
import { createAcceptanceOutput, describeHeadlessRun, closeAcceptanceBrowsers } from './lib/headless-runtime.mjs';

const origin = process.env.ACCEPTANCE_URL ?? 'http://127.0.0.1:5173/';
const url = new URL(origin);
url.searchParams.set('campaignTileLab', '1');
if (process.argv.length > 2) {
  assert.deepEqual(process.argv.slice(2), ['--preflight'], 'Only --preflight is supported');
  console.log(JSON.stringify(describeHeadlessRun({ url: url.href, name: 'map-tile-lab' }), null, 2));
  process.exit(0);
}
const output = await createAcceptanceOutput('map-tile-lab');
const report = {
  url: url.href,
  classification: 'candidate runtime evidence only; not M04 acceptance',
  status: 'RUNNING',
  checks: [],
  diagnostics: [],
  screenshots: [],
  launches: [],
};
const browsers = [];

const check = (name, actual) => {
  report.checks.push({ name, result: 'PASS', actual });
  console.log(`PASS ${name}`);
};

async function waitForLab(browser, timeoutMs = 20000) {
  const end = Date.now() + timeoutMs;
  let last;
  while (Date.now() < end) {
    last = await browser.read('window.__CAMPAIGN_MAP_TILE_LAB__?.snapshot() ?? null');
    if (last?.ready) return last;
    if (last?.failed) throw new Error(`map tile lab failed: ${last.failed}`);
    await delay(50);
  }
  throw new Error(`Timed out waiting for campaign tile lab; last=${JSON.stringify(last)}`);
}

const snapshot = browser => browser.read('window.__CAMPAIGN_MAP_TILE_LAB__?.snapshot() ?? null');

async function capture(browser, name) {
  const path = join(output, `${name}.png`);
  await browser.capture(path);
  report.screenshots.push(path);
  return path;
}

async function tapAndRead(browser, code, duration = 260) {
  await browser.tap(code, duration);
  await delay(80);
  return snapshot(browser);
}

async function walkTo(browser, target, tolerance = 18, timeoutMs = 30000) {
  const end = Date.now() + timeoutMs;
  let current;
  while (Date.now() < end) {
    current = await snapshot(browser);
    const { x, y } = current.player.position;
    const dx = target.x - x;
    const dy = target.y - y;
    if (Math.hypot(dx, dy) <= tolerance) return current;
    const code = Math.abs(dx) > Math.abs(dy)
      ? (dx > 0 ? 'ArrowRight' : 'ArrowLeft')
      : (dy > 0 ? 'ArrowDown' : 'ArrowUp');
    const distance = Math.abs(code === 'ArrowLeft' || code === 'ArrowRight' ? dx : dy);
    const holdMs = Math.max(70, Math.min(380, distance / 260 * 1000 * 0.88));
    await browser.tap(code, holdMs);
    await delay(45);
  }
  throw new Error(`Keyboard walk stalled before ${JSON.stringify(target)}; state=${JSON.stringify(current)}`);
}

function groupDepths(state, groupId) {
  return state.depthOrder.filter(entry => entry.kind === 'foreground' && entry.groupId === groupId);
}

try {
  const browser = await openBrowser(url.href, { width: 1280, height: 720 });
  browsers.push(browser);
  report.launches.push(browser.launchInfo);
  let state = await waitForLab(browser);

  assert.equal(state.scene, 'CampaignMapTileLabScene');
  assert.equal(state.candidateOnly, true);
  assert.equal(state.candidateStatus, 'unreviewed');
  assert.equal(state.manifest.width, 4096);
  assert.equal(state.manifest.height, 4096);
  assert.equal(state.manifest.colourTileCount, 16);
  assert.equal(state.manifest.maskTileCount, 16);
  assert.equal(state.manifest.worldBounds.width, 8192);
  assert.equal(state.manifest.worldBounds.height, 8192);
  assert.equal(state.collisionRegistered, false);
  assert.equal(state.productionSpawnAnchor, false);
  assert(state.maskMethod.toLowerCase().includes('nearest-neighbour'));
  assert(state.warnings.some(text => text.includes('不能据此宣称 M04 通过')));
  check('dev route loads all 16 candidate colour/mask pairs in 8192² world space without production collision/spawn claims', {
    mapId: state.manifest.mapId,
    colourTiles: state.manifest.colourTileCount,
    maskTiles: state.manifest.maskTileCount,
    worldBounds: state.manifest.worldBounds,
    maskMethod: state.maskMethod,
    candidateOnly: state.candidateOnly,
  });
  await capture(browser, '01-candidate-start');

  const playerStart = state.player.position;
  const left = await tapAndRead(browser, 'ArrowLeft', 280);
  assert(left.player.position.x < playerStart.x - 25, 'left arrow did not move the real player sprite');
  const right = await tapAndRead(browser, 'ArrowRight', 560);
  assert(right.player.position.x > left.player.position.x + 25, 'right arrow did not move the real player sprite');
  const up = await tapAndRead(browser, 'ArrowUp', 260);
  assert(up.player.position.y < right.player.position.y - 25, 'up arrow did not move the real player sprite');
  const down = await tapAndRead(browser, 'ArrowDown', 520);
  assert(down.player.position.y > up.player.position.y + 25, 'down arrow did not move the real player sprite');
  assert.equal(down.player.texture, 'fighter_directional');
  assert.equal(down.player.originY, 114 / 128);
  assert.equal(down.player.tint, 0x1b1712, 'candidate actor should use the approved burnt-ink silhouette');
  check('real keyboard input moves the actor left/right/up/down with the configured feet anchor', {
    start: playerStart,
    left: left.player.position,
    right: right.player.position,
    up: up.player.position,
    down: down.player.position,
    sprite: down.player.texture,
    feetOriginY: down.player.originY,
    silhouetteTint: `#${down.player.tint.toString(16).padStart(6, '0')}`,
  });

  const selectedGroup = state.groups.find(group => group.id === 'south-gate-front-roof');
  assert(selectedGroup?.present && selectedGroup.fragmentCount > 0, 'selected candidate roof group has no extracted fragments');
  const xTarget = Math.max(selectedGroup.polygonWorldBounds.x + 20,
    Math.min(playerStart.x, selectedGroup.polygonWorldBounds.x + selectedGroup.polygonWorldBounds.width - 20));
  const beforeY = selectedGroup.depthAnchorY + 70;
  const afterY = selectedGroup.depthAnchorY - 220;

  state = await walkTo(browser, { x: xTarget, y: beforeY });
  let layers = groupDepths(state, selectedGroup.id);
  assert(layers.length > 0);
  assert(state.player.feetWorldY > selectedGroup.depthAnchorY);
  assert(state.player.depth > Math.max(...layers.map(layer => layer.depth)),
    'actor should render after the candidate roof when its feet Y is below the depth anchor');
  await capture(browser, '02-south-gate-front-before-crossing');
  check('actual Phaser display depths put the actor after the selected foreground group on its front side', {
    groupId: selectedGroup.id,
    anchorY: selectedGroup.depthAnchorY,
    actorFeetY: state.player.feetWorldY,
    actorDepth: state.player.depth,
    foregroundDepths: layers.map(layer => layer.depth),
  });

  state = await walkTo(browser, { x: xTarget, y: afterY });
  layers = groupDepths(state, selectedGroup.id);
  assert(state.player.feetWorldY < selectedGroup.depthAnchorY);
  assert(state.player.depth < Math.min(...layers.map(layer => layer.depth)),
    'actor should render before the candidate roof when its feet Y is above the depth anchor');
  await capture(browser, '03-south-gate-behind-after-crossing');
  check('actual Phaser display depths reverse across the group anchor during real forward traversal', {
    groupId: selectedGroup.id,
    anchorY: selectedGroup.depthAnchorY,
    actorFeetY: state.player.feetWorldY,
    actorDepth: state.player.depth,
    foregroundDepths: layers.map(layer => layer.depth),
  });

  state = await walkTo(browser, { x: xTarget, y: beforeY });
  layers = groupDepths(state, selectedGroup.id);
  assert(state.player.depth > Math.max(...layers.map(layer => layer.depth)), 'reverse traversal did not restore front-side ordering');
  await capture(browser, '04-south-gate-return-crossing');
  check('reverse keyboard traversal restores the opposite side of the same candidate depth layer', {
    groupId: selectedGroup.id,
    actorFeetY: state.player.feetWorldY,
    actorDepth: state.player.depth,
    foregroundDepths: layers.map(layer => layer.depth),
  });

  report.diagnostics.push(...browser.errors);
  assert.deepEqual(report.diagnostics, [], 'headless browser emitted console, network, or HTTP errors');
  check('headless isolated-browser diagnostics are clean', report.diagnostics);
  await browser.close();
  browsers.splice(browsers.indexOf(browser), 1);
  report.status = 'PASS';
} catch (error) {
  report.status = 'FAIL';
  report.error = error.stack ?? String(error);
  if (error.launchInfo) report.launches.push(error.launchInfo);
  report.diagnostics = browsers.flatMap(browser => browser.errors);
  console.error(report.error);
  process.exitCode = 1;
} finally {
  await closeAcceptanceBrowsers(browsers, report);
  report.outputDirectory = output;
  await writeFile(join(output, 'browser-verification.json'), `${JSON.stringify(report, null, 2)}\n`);
}

console.log(`${report.status}: ${report.checks.length} candidate map tile lab checks`);
console.log(`REPORT ${join(output, 'browser-verification.json')}`);
