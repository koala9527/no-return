import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { openBrowser, delay } from './lib/browser-cdp.mjs';
import { createAcceptanceOutput, describeHeadlessRun, closeAcceptanceBrowsers } from './lib/headless-runtime.mjs';

// Inspection is read-only. Movement, reset, dialogue and navigation use real input.
const origin = process.env.ACCEPTANCE_URL ?? 'http://127.0.0.1:4179/';
const url = new URL(origin); url.searchParams.set('campaignLab', '1');
if (process.argv.length > 2) {
  assert.deepEqual(process.argv.slice(2), ['--preflight'], 'Only --preflight is supported');
  console.log(JSON.stringify(describeHeadlessRun({ url: url.href, name: 'campaign-graybox' }), null, 2));
  process.exit(0);
}
const output = await createAcceptanceOutput('campaign-graybox');
const report = { url: url.href, classification: 'spatial graybox runtime only; not production map acceptance',
  status: 'RUNNING', checks: [], diagnostics: [], screenshots: [], launches: [], outputDirectory: output };
const browsers = [];
const check = (name, actual) => { report.checks.push({ name, result: 'PASS', actual }); console.log(`PASS ${name}`); };
const capture = async (browser, name) => {
  const path = join(output, `${name}.png`); await browser.capture(path); report.screenshots.push(path);
};
const labReady = browser => browser.waitFor(s => s?.scene === 'CampaignMapLabScene' && s.ready, 'graybox entry', 8000);
const clickDesign = async (browser, point, touch = false) => {
  const r = await browser.read('(()=>{const r=document.querySelector("canvas").getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height}})()');
  const x = r.x + point.x * r.width / 1280, y = r.y + point.y * r.height / 720;
  if (touch) {
    await browser.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 0 }] });
    await delay(400);
    await browser.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  } else await browser.click(x, y);
};
const walkTo = async (browser, target) => {
  const end = Date.now() + 40000;
  while (Date.now() < end) {
    const { player } = await browser.snapshot();
    const dx = target.x - player.position.x, dy = target.y - player.position.y;
    if (Math.hypot(dx, dy) <= 20) return;
    const code = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'ArrowRight' : 'ArrowLeft') : (dy > 0 ? 'ArrowDown' : 'ArrowUp');
    const distance = Math.max(Math.abs(dx), Math.abs(dy));
    const speed = (await browser.snapshot()).moveSpeed;
    await browser.tap(code, Math.max(18, Math.min(150, distance / speed * 800)));
    // Allow Phaser's next update tick to consume the released key before the next direction change.
    await delay(45);
  }
  throw new Error(`Real-input walk stalled before ${JSON.stringify(target)}; state=${JSON.stringify(await browser.snapshot())}`);
};
const routePath = (routes, start, destination) => {
  const queue = [{ node: start, steps: [] }], seen = new Set([start]);
  while (queue.length) {
    const item = queue.shift();
    if (item.node === destination) return item.steps;
    for (const route of routes) {
      const reverse = route.to === item.node;
      if (route.from !== item.node && !reverse) continue;
      const next = reverse ? route.from : route.to;
      if (seen.has(next)) continue;
      seen.add(next); queue.push({ node: next, steps: [...item.steps, reverse ? [...route.points].reverse() : route.points] });
    }
  }
  throw new Error(`No authored route from ${start} to ${destination}`);
};
const reset = async browser => { await browser.tap('KeyR'); await delay(80); };
const goToLocation = async (browser, initial, locationId) => {
  await reset(browser);
  for (const points of routePath(initial.routes, initial.entryLocationId, locationId)) {
    for (const point of points) await walkTo(browser, point);
  }
};

try {
  const browser = await openBrowser(url.href); browsers.push(browser);
  report.launches.push(browser.launchInfo);
  const initial = await labReady(browser);
  assert.equal(initial.encounters.length, 4);
  assert.equal(initial.encounters.filter(e => e.role === 'mini-boss').length, 3);
  assert.equal(initial.encounters.filter(e => e.role === 'boss').length, 1);
  assert(initial.obstacles.length > 0 && initial.checkpoints.length >= 3);
  check('development entry loads four-encounter spatial graybox', { worldBounds: initial.worldBounds, obstacles: initial.obstacles.length });
  await capture(browser, '01-start');
  await browser.tap('ArrowLeft', 350);
  const moved = await browser.snapshot();
  assert(moved.player.position.x < initial.player.position.x - 25);
  await reset(browser);
  assert.deepEqual((await browser.snapshot()).player.position, initial.playerStart);
  check('keyboard moves the actor and resets through actual input', moved.player.position);

  await browser.tap('KeyM');
  assert.equal((await browser.snapshot()).mode, 'overview');
  await capture(browser, '02-overview');
  await browser.tap('KeyM');
  assert.equal((await browser.snapshot()).mode, 'follow');
  check('overview and follow modes preserve spatial state', true);

  const wall = initial.obstacles[0];
  const wallApproach = { x: wall.x + wall.width / 2, y: wall.y + wall.height + initial.actorRadius + 80 };
  await walkTo(browser, { x: wallApproach.x, y: initial.playerStart.y });
  await walkTo(browser, wallApproach);
  await browser.tap('ArrowUp', 650);
  const blocked = await browser.snapshot();
  assert(blocked.player.position.y >= wall.y + wall.height + initial.actorRadius);
  assert(blocked.player.position.y < wallApproach.y - 20);
  check('a solid wall blocks actual movement with the actor radius', blocked.player.position);

  await reset(browser);
  const entryNpc = initial.npcSpawns.find(npc => npc.locationId === initial.entryLocationId && npc.prerequisiteFacts.length === 0);
  assert(entryNpc);
  await walkTo(browser, entryNpc.position);
  assert.equal((await browser.snapshot()).nearbyNpcId, entryNpc.id);
  await browser.tap('KeyF');
  assert.deepEqual((await browser.snapshot()).dialogue, entryNpc.lines);
  const conversationPosition = (await browser.snapshot()).player.position;
  await browser.tap('ArrowRight', 180);
  assert.deepEqual((await browser.snapshot()).player.position, conversationPosition);
  await capture(browser, '03-entry-npc');
  await browser.tap('Enter');
  check('the entry NPC is reachable and dialogue pauses actor movement', entryNpc.id);

  for (const encounter of initial.encounters) {
    const approach = initial.routes.find(r => r.id === encounter.approachRouteId);
    assert(approach);
    await goToLocation(browser, initial, approach.from);
    for (const point of approach.points) await walkTo(browser, point);
    const reached = await browser.snapshot();
    assert(reached.visitedLocationIds.includes(encounter.locationId));
    assert.equal(reached.nearbyEncounterId, encounter.id);
    await browser.tap('KeyF');
    assert((await browser.snapshot()).dialogue?.length > 0);
    await capture(browser, `03-${encounter.id}`);
    await browser.tap('Enter');
    check(`authored route reaches ${encounter.id} and shows its opening`, reached.player.position);
    const checkpoint = initial.checkpoints.find(point => point.id === encounter.safeCheckpointId);
    assert(checkpoint);
    await walkTo(browser, checkpoint.position);
    check(`safe checkpoint ${checkpoint.id} is reachable from its encounter`, (await browser.snapshot()).player.position);
    await walkTo(browser, encounter.spawn);
  }
  const finalEncounter = initial.encounters.find(encounter => encounter.role === 'boss');
  for (const points of routePath(initial.routes, finalEncounter.locationId, initial.exitLocationId)) {
    for (const point of points) await walkTo(browser, point);
  }
  await walkTo(browser, initial.exit);
  assert((await browser.snapshot()).visitedLocationIds.includes('herb-garden'));
  check('the final arena returns through the herb garden to the evacuation exit', (await browser.snapshot()).player.position);

  // Keep only one SwiftShader/Phaser renderer alive at a time; the long route
  // above exercises two cameras and several large worlds before the entry check.
  assert.deepEqual(browser.errors, []);
  report.diagnostics.push(...browser.errors);
  await browser.close();
  browsers.splice(browsers.indexOf(browser), 1);

  const normal = await openBrowser(origin); browsers.push(normal);
  report.launches.push(normal.launchInfo);
  await normal.waitFor(s => s?.scene === 'TitleScene', 'unchanged default title');
  check('default URL still opens the existing title scene', true);
  assert.deepEqual(normal.errors, []);
  report.diagnostics.push(...normal.errors);
  await normal.close();
  browsers.splice(browsers.indexOf(normal), 1);

  const mobile = await openBrowser(url.href, { width: 960, height: 540, mobile: true }); browsers.push(mobile);
  report.launches.push(mobile.launchInfo);
  const touchStart = await labReady(mobile);
  await mobile.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 3 });
  await clickDesign(mobile, touchStart.controls.left, true);
  const touchMoved = await mobile.snapshot();
  assert(touchMoved.player.position.x < touchStart.player.position.x - 25);
  await clickDesign(mobile, touchStart.controls.reset, true);
  await delay(80);
  assert.deepEqual((await mobile.snapshot()).player.position, touchStart.playerStart);
  await clickDesign(mobile, touchStart.controls.overview, true);
  assert.equal((await mobile.snapshot()).mode, 'overview');
  await capture(mobile, '04-touch-overview');
  await clickDesign(mobile, touchStart.controls.back, true);
  await mobile.waitFor(s => s?.scene === 'TitleScene', 'return to existing title');
  check('touch movement, reset, overview and return work in landscape', true);

  report.diagnostics.push(...browsers.flatMap(b => b.errors));
  assert.deepEqual(report.diagnostics, []);
  check('console and network diagnostics are empty', true);
  report.status = 'PASS';
} catch (error) {
  report.status = 'FAIL'; report.error = error.stack ?? String(error);
  if (error.launchInfo) report.launches.push(error.launchInfo);
  report.diagnostics = browsers.flatMap(b => b.errors);
  console.error(report.error); process.exitCode = 1;
} finally {
  await closeAcceptanceBrowsers(browsers, report);
  writeFileSync(join(output, 'browser-verification.json'), JSON.stringify(report, null, 2) + '\n');
}
console.log(`${report.status}: ${report.checks.length} graybox browser checks`);
console.log(`REPORT ${join(output, 'browser-verification.json')}`);
