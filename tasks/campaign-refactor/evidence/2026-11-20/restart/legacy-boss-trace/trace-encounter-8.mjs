import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { openBrowser, delay } from './browser-cdp.mjs';
import { chapterDriver } from './chapter-driver.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const url = process.env.ACCEPTANCE_URL ?? 'http://127.0.0.1:4179/';
const output = path.join(here, 'trace.json');
const onceMarker = path.join(here, 'single-run.started');
const png = path.join(here, 'failure.png');
const startedAt = new Date().toISOString();
const report = { url, startedAt, runCount: 1, result: 'RUNNING', source: 'isolated copy of existing chapter-driver; no changes to gameplay/production or original tools', entry: {}, fights: [], fight8: null, error: null };
let browser;
const sha = file => createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const distance = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
const designClick = async (b, x, y) => {
  const r = await b.read('(()=>{const r=document.querySelector("canvas").getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height}})()');
  return b.click(r.x + x * r.width / 1280, r.y + y * r.height / 720);
};
async function enterFirst(b) {
  await b.waitFor(s => s?.scene === 'TitleScene', 'title');
  await delay(800);
  await designClick(b, 640, 472);
  await b.waitFor(s => s?.scene === 'ChapterSelectScene', 'chapters');
  await delay(400);
  await designClick(b, 198, 350);
  await b.waitFor(s => s?.scene === 'PreloadScene', 'preload');
  await delay(450);
  await b.tap('Enter');
  return b.waitFor(s => s?.scene === 'BattleScene' && s.panel === 'intro', 'intro', 20000);
}
const school = id => ['light-step', 'snow-step', 'roaming-dragon'].includes(id) ? 'wind'
  : ['long-edge', 'swift-hand', 'break-army'].includes(id) ? 'blade' : 'calm';
async function chooseOffer(b) {
  const before = await b.waitFor(s => s?.panel === 'draft', 'draft');
  const counts = { wind: 0, blade: 0, calm: 0 };
  for (const id of before.cards.owned) counts[school(id)]++;
  const candidates = before.cards.pending.cards;
  const selected = [...candidates].sort((a, z) => counts[school(z)] - counts[school(a)])[0];
  const index = candidates.indexOf(selected);
  await b.tap(`Digit${index + 1}`);
  await b.tap('Enter');
  const loadout = await b.waitFor(s => s?.panel === 'loadout', 'loadout');
  if (loadout.cards.owned.length !== before.cards.owned.length + 1 || !loadout.cards.owned.includes(selected)) throw new Error('Real card choice did not commit');
  await b.tap('Enter');
  await b.waitFor(s => s?.panel === null, 'resume');
  return selected;
}
async function secret(b, driver, id) {
  const location = (await b.snapshot()).secretLocations.find(item => item.id === id);
  if (!location) throw new Error(`Secret location not found: ${id}`);
  await driver.goTo(location.position);
  if ((await b.snapshot()).secrets.nearby !== id) throw new Error(`Real movement did not reach ${id}`);
  for (let step = 1; step <= location.interactions; step++) {
    await b.tap('KeyF');
    if ((await b.snapshot()).secrets.steps[id] !== step) throw new Error(`${id} interaction ${step} did not register`);
  }
  const found = await b.waitFor(s => s?.panel === 'secret', `${id} discovery`);
  await b.tap('Enter');
  const tokens = (await b.snapshot()).cards.rerolls;
  const interior = await b.snapshot();
  if (!interior.currentBuildingId) throw new Error(`${id} did not enter its authored building`);
  await b.tap('KeyF');
  if ((await b.snapshot()).cards.rerolls !== tokens) throw new Error('Building lore unexpectedly granted a reroll');
  await b.waitFor(s => s?.panel === 'secret', `${id} building story`);
  await delay(120);
  await b.tap('Enter');
  return found;
}
async function reproduceOpeningInput(b) {
  await b.waitFor(s => s?.scene === 'TitleScene', 'title');
  await delay(800);
  await b.tap('KeyC');
  await b.waitFor(s => s?.menus?.view === 'catalog', 'title catalog');
  await b.tap('Digit2'); await b.tap('ArrowRight'); await b.tap('Escape');
  const intro = await enterFirst(b);
  await b.key('KeyW', true); await b.tap('KeyJ'); await delay(180); await b.key('KeyW', false);
  const still = await b.snapshot();
  if (still.frame !== intro.frame || JSON.stringify(still.player.position) !== JSON.stringify(intro.player.position)) throw new Error('Intro did not isolate combat input');
  await b.tap('Enter');
  const draft = await b.waitFor(s => s?.panel === 'draft', 'opening draft');
  await b.tap('KeyJ'); await delay(150); await b.tap('Escape'); await b.tap('KeyC');
  if (JSON.stringify((await b.snapshot()).cards) !== JSON.stringify(draft.cards)) throw new Error('Opening menu changed card offer');
  const openingCard = await chooseOffer(b);
  const bag = await b.snapshot();
  await b.tap('KeyC'); await b.waitFor(s => s?.panel === 'loadout', 'bag');
  await b.tap('Digit1'); await b.tap('Digit1'); await b.tap('Enter');
  await b.tap('KeyS', 75); await b.tap('KeyK', 20); await b.tap('Space', 20); await delay(330);
  await b.tap('KeyQ', 20); await delay(380); await b.key('KeyW', true); await b.key('KeyL', true); await delay(60);
  await b.key('KeyW', false); await b.key('KeyL', false); await b.tap('Escape');
  const pause = await b.waitFor(s => s?.panel === 'pause', 'pause');
  await b.key('KeyW', true); await b.tap('KeyJ'); await delay(180); await b.key('KeyW', false);
  if (JSON.stringify((await b.snapshot()).hazards) !== JSON.stringify(pause.hazards)) throw new Error('Pause input advanced hazards');
  for (let i = 0; i < 3; i++) await designClick(b, 640, 455);
  await b.tap('Escape');
  if (bag.cards.owned.length < 1) throw new Error('Opening card choice did not persist');
  return openingCard;
}
const supplies = async (b, driver) => {
  const state = await b.snapshot();
  if ((state.durability?.current ?? 0) >= 65) return;
  const candidates = state.pickups.filter(p => ['long_saber', 'heavy_saber'].includes(p.weaponId) && p.durability >= 90)
    .map(p => ({ ...p, distance: distance(state.player.position, p.position) }))
    .sort((a, z) => a.distance - z.distance);
  if (candidates[0]?.distance <= 650) {
    await driver.goTo(candidates[0].position);
    await b.tap('KeyE', 90);
    await delay(110);
    if ((await b.snapshot()).durability.current < 90) throw new Error('Real pickup failed');
  }
};
async function beforeFight(b, driver, target) {
  await b.waitFor(s => s?.enemy?.alive && s.encounter === target, `encounter ${target}`);
  const state = await b.snapshot();
  const enemy = state.enemy.position, p = state.player.position;
  if (distance(p, enemy) > 620) {
    const boxes = [...state.obstacles, ...state.hazards.map(h => h.bounds)];
    const clear = point => !boxes.some(box => point.x > box.x - 48 && point.x < box.x + box.width + 48
      && point.y > box.y - 48 && point.y < box.y + box.height + 48);
    const angle = Math.atan2(p.y - enemy.y, p.x - enemy.x);
    const approaches = Array.from({ length: 32 }, (_, index) => ({
      x: enemy.x + Math.cos(angle + index * Math.PI / 16) * 550,
      y: enemy.y + Math.sin(angle + index * Math.PI / 16) * 550,
    })).filter(point => Array.from({ length: 23 }, (_, i) => ({
      x: enemy.x + (point.x - enemy.x) * i / 22, y: enemy.y + (point.y - enemy.y) * i / 22,
    })).every(clear)).sort((a, z) => distance(p, a) - distance(p, z));
    if (!approaches.length) throw new Error(`Encounter ${target} has no clear approach`);
    await driver.goTo(approaches[0]);
  }
}

try {
  fs.writeFileSync(onceMarker, `${new Date().toISOString()}\n${url}\n`, { flag: 'wx' });
  const parsedUrl = new URL(url);
  if (parsedUrl.origin !== 'http://127.0.0.1:4179') throw new Error(`Required 14:00 legacy base is not selected: ${url}`);
  const probe = await fetch(url);
  report.entry.preflight = { status: probe.status, redirectedUrl: probe.url, contentType: probe.headers.get('content-type') };
  if (!probe.ok || probe.url !== url) throw new Error(`4179 legacy entry is unavailable/redirected: ${JSON.stringify(report.entry.preflight)}`);
  browser = await openBrowser(url);
  report.entry = { ...report.entry, headlessProfile: browser.profile, openedAt: new Date().toISOString(), viewport: [1280, 720], hashCopies: {
    'browser-cdp.mjs': sha(path.join(here, 'browser-cdp.mjs')),
    'chapter-driver.mjs': sha(path.join(here, 'chapter-driver.mjs')),
  } };
  const ring = [];
  const held = new Set();
  const RING_SIZE = 30;
  let seq = 0;
  const recorder = {
    targetDefeated: 8, active: false, current: null, roundCount: 0, keyEventCount: 0,
    arm() { this.active = true; },
    beginRound(state) {
      this.current = { ...state, round: ++this.roundCount, time: new Date().toISOString(), selectedKeys: [], keyEvents: [] };
    },
    selectedKeys(keys) { if (this.active && this.current) this.current.selectedKeys = [...keys]; },
    keyEvent(event) { if (!this.active) return; this.keyEventCount++; if (this.current) this.current.keyEvents.push(event); },
    endRound() {
      if (!this.current) return;
      ring.push(this.current);
      if (ring.length > RING_SIZE) ring.shift();
      this.current = null;
    },
    closeRound() { this.endRound(); this.active = false; },
  };
  const originalKey = browser.key;
  browser.key = async (code, down) => {
    const item = { seq: ++seq, atMs: Number(process.hrtime.bigint() / 1000000n), code, type: down ? 'keyDown' : 'keyUp' };
    try {
      item.ack = await originalKey(code, down);
      item.ackStatus = 'resolved';
      if (down) held.add(code); else held.delete(code);
      recorder.keyEvent(item);
      return item.ack;
    } catch (error) {
      item.ackStatus = 'rejected'; item.error = String(error); recorder.keyEvent(item); throw error;
    }
  };
  // Browser helper's original tap closes over its private key function; make an identical physical
  // keyDown/hold/keyUp sequence through the wrapper so each CDP acknowledgement is observable.
  browser.tap = async (code, hold = 40) => {
    await browser.key(code, true);
    await delay(hold);
    await browser.key(code, false);
  };
  const driver = chapterDriver(browser, { traceRecorder: recorder });
  report.openingCard = await reproduceOpeningInput(browser);
  for (let target = 1; target <= 7; target++) {
    await beforeFight(browser, driver, target);
    const start = await browser.snapshot();
    const record = { target, enemyLabel: start.enemyLabel, weapon: start.weapon, durability: start.durability?.current, startPosition: start.player.position, bossFlagPassedToDriver: start.enemy.guard, startedAt: new Date().toISOString() };
    try {
      const result = await driver.fight(target, { boss: start.enemy.guard, trace: [] });
      record.result = 'DEFEATED'; record.defeated = result.defeated; record.frame = result.frame;
    } catch (error) { record.result = 'FAILED'; record.error = String(error); report.fights.push(record); throw error; }
    report.fights.push(record);
    if (target === 1 || target === 6) record.secret = (await secret(browser, driver, target === 1 ? 'old-bell' : 'bamboo-cat')).secrets.discovered;
    if (target === 4) {
      if (record.result !== 'DEFEATED') throw new Error('Encounter 4 did not resolve');
      const reward = await browser.waitFor(s => s?.panel === 'draft', 'second draft');
      if (reward.cards.rerolls !== 1 || reward.durability.current !== 100) throw new Error('Encounter 4 checkpoint reward differs from original run');
      await browser.tap('KeyR');
      const changed = await browser.snapshot();
      if (changed.cards.rerolls !== 0 || JSON.stringify(changed.cards.owned) !== JSON.stringify(reward.cards.owned)) throw new Error('Real reroll failed');
      record.card = await chooseOffer(browser);
      const beforeDeath = await browser.snapshot();
      const warning = await browser.waitFor(s => s?.hazards[0]?.phase === 'warning', 'hazard warning');
      const hazard = warning.hazards[0].bounds;
      try { await driver.goTo({ x: hazard.x + hazard.width / 2, y: hazard.y + hazard.height / 2 }, 8, 60000, { avoidHazards: false }); }
      catch (error) { if ((await browser.snapshot()).player.alive) throw error; }
      const dead = await browser.waitFor(s => s?.panel === 'death', 'intentional hazard death', 9000);
      if (!dead.events.some(event => event.name === 'PLAYER_DIED:HAZARD')) throw new Error('Intentional hazard death did not reproduce');
      await browser.tap('Enter');
      const retry = await browser.waitFor(s => s?.panel === 'intro' && s.defeated === 4, 'checkpoint retry');
      if (JSON.stringify(retry.cards) !== JSON.stringify(beforeDeath.cards) || JSON.stringify(retry.secrets.discovered) !== JSON.stringify(['old-bell'])) throw new Error('Real checkpoint retry changed cards/secrets');
      await browser.tap('Enter');
      await browser.waitFor(s => s?.panel === null, 'resume checkpoint retry');
      record.hazardRetry = { checkpoint: retry.checkpoint, deaths: retry.deaths, cardsRestored: true, secretsRestored: true };
    }
    if (target < 8) await supplies(browser, driver);
  }
  await beforeFight(browser, driver, 8);
  const start = await browser.snapshot();
  report.fight8 = {
    target: 8, label: start.enemyLabel, weapon: start.weapon, durability: start.durability?.current,
    defeatedBeforeFight: start.defeated, encounter: start.encounter, panelAtFightStart: start.panel,
    playerAtFightStart: start.player, enemyAtFightStart: start.enemy,
    distanceAtFightStart: distance(start.player.position, start.enemy.position),
    bossFlagPassedToDriver: start.enemy.guard,
    traceStartedAt: new Date().toISOString(), samples: [], events: [], result: 'RUNNING',
  };
  recorder.arm();
  try {
    const result = await driver.fight(8, { boss: start.enemy.guard, trace: [] });
    report.fight8.result = 'DEFEATED'; report.fight8.terminal = { frame: result.frame, defeated: result.defeated, player: result.player, enemy: result.enemy };
  } catch (error) {
    report.fight8.result = 'FAILED'; report.fight8.error = String(error);
    try { report.fight8.terminal = await browser.snapshot(); } catch { /* original failure remains */ }
  } finally {
    recorder.closeRound();
    report.fight8.traceEndedAt = new Date().toISOString();
    report.fight8.sampleCount = recorder.roundCount;
    report.fight8.samples = ring.slice(-RING_SIZE);
    report.fight8.totalKeyEvents = recorder.keyEventCount;
    report.fight8.phases = [...new Set(ring.map(s => `${s.enemy.action}:${s.enemy.phase}:guard=${s.enemy.guard}`))];
  }
  report.result = report.fight8.result;
  report.fight8.startedAfterDefeated = report.fights.at(-1)?.defeated;
  report.fight8.rootCauseCandidate = report.fight8.bossFlagPassedToDriver
    ? 'boss branch selected at fight start; examine terminal samples for guard-phase-dependent approach/KeyL choices and hit timing'
    : 'non-boss branch selected at fight start; compare later dynamic enemy.guard transitions to the static false flag';
} catch (error) {
  report.result = 'SETUP_OR_PREPARATION_FAILED';
  report.error = error?.stack ?? String(error);
  if (browser) { try { report.lastSnapshot = await browser.snapshot(); } catch {} }
} finally {
  if (browser) {
    try { await browser.capture(png); report.failureScreenshot = png; } catch {}
    await browser.close();
  }
  report.completedAt = new Date().toISOString();
  fs.writeFileSync(output, JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify({ result: report.result, fight8: report.fight8 && { label: report.fight8.label, bossFlag: report.fight8.bossFlagPassedToDriver, sampleCount: report.fight8.sampleCount, totalKeyEvents: report.fight8.totalKeyEvents, phases: report.fight8.phases, lastSample: report.fight8.samples?.at(-1) && { frame: report.fight8.samples.at(-1).frame, distance: report.fight8.samples.at(-1).distance, facingDot: report.fight8.samples.at(-1).facingDot, player: report.fight8.samples.at(-1).player, enemy: report.fight8.samples.at(-1).enemy }, terminal: report.fight8.terminal && { player: report.fight8.terminal.player, enemy: report.fight8.terminal.enemy } }, error: report.error, tracePath: output, screenshot: report.failureScreenshot }, null, 2));
  console.log(`${report.result}: ${output}`);
}
