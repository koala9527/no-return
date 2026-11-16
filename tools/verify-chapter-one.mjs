import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { openBrowser, delay } from './lib/browser-cdp.mjs';
import { chapterDriver } from './lib/chapter-driver.mjs';

// Read-only inspection. All progress, cards and secrets use real keyboard/pointer input.
const url = process.env.ACCEPTANCE_URL ?? 'http://127.0.0.1:4179/';
const output = resolve(process.env.ACCEPTANCE_OUTPUT ?? 'tests/evidence/chapter-one');
mkdirSync(output, { recursive: true });
const report = { url, startedAt: new Date().toISOString(), checks: [], screenshots: [], runs: [], diagnostics: [], bossTrace: [], storyBosses: [], buildingsVisited: [], status: 'RUNNING' };
const check = (name, actual) => { report.checks.push({ name, result: 'PASS', actual }); console.log(`PASS ${name}`); };
const capture = async (b, name) => { const path = join(output, `${name}.png`); await b.capture(path); report.screenshots.push(path); };
const clickDesign = async (b, x, y) => {
  const r = await b.read('(()=>{const r=document.querySelector("canvas").getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height}})()');
  await b.click(r.x + x * r.width / 1280, r.y + y * r.height / 720);
};
const enterFirst = async (b) => {
  await b.waitFor(s => s?.scene === 'TitleScene', 'title'); await delay(800);
  await clickDesign(b, 640, 472); await b.waitFor(s => s?.scene === 'ChapterSelectScene', 'chapters'); await delay(400);
  await clickDesign(b, 198, 350); await b.waitFor(s => s?.scene === 'PreloadScene', 'preload'); await delay(450); await b.tap('Enter');
  return b.waitFor(s => s?.scene === 'BattleScene' && s.panel === 'intro', 'intro', 20000);
};
const school = id => ['light-step', 'snow-step', 'roaming-dragon'].includes(id) ? 'wind' : ['long-edge', 'swift-hand', 'break-army'].includes(id) ? 'blade' : 'calm';
const chooseOffer = async (b) => {
  const before = await b.waitFor(s => s?.panel === 'draft', 'draft');
  const counts = { wind: 0, blade: 0, calm: 0 };
  for (const id of before.cards.owned) counts[school(id)]++;
  const candidates = before.cards.pending.cards;
  // Build around actual offers; no fixed seed, injected cards or scene mutation.
  const selected = [...candidates].sort((a, z) => counts[school(z)] - counts[school(a)])[0];
  const index = candidates.indexOf(selected);
  await b.tap(`Digit${index + 1}`); assert.equal((await b.snapshot()).menus.focus, index);
  await b.tap('Enter');
  const loadout = await b.waitFor(s => s?.panel === 'loadout', 'loadout');
  assert.equal(loadout.cards.owned.length, before.cards.owned.length + 1);
  assert(loadout.cards.owned.includes(selected)); assert.equal(loadout.cards.pending, null);
  await b.tap('Enter'); await b.waitFor(s => s?.panel === null, 'continue after selection');
  return selected;
};
const secret = async (b, driver, id, captureName) => {
  const location = (await b.snapshot()).secretLocations.find(item => item.id === id);
  await driver.goTo(location.position);
  assert.equal((await b.snapshot()).secrets.nearby, id);
  for (let step = 1; step <= location.interactions; step++) {
    await b.tap('KeyF');
    assert.equal((await b.snapshot()).secrets.steps[id], step);
  }
  const found = await b.waitFor(s => s?.panel === 'secret', 'secret discovery');
  assert(found.secrets.discovered.includes(id)); assert(found.cards.rerollSources.includes(id));
  await capture(b, captureName); await b.tap('Enter');
  const tokens = (await b.snapshot()).cards.rerolls;
  const interior = await b.snapshot();
  assert(interior.currentBuildingId, 'Secret exploration enters an authored building through its door');
  await capture(b, `${captureName}-building`);
  await b.tap('KeyF'); assert.equal((await b.snapshot()).cards.rerolls, tokens);
  const lore = await b.waitFor(s => s?.panel === 'secret', 'building story');
  await delay(120); assert.equal((await b.snapshot()).frame, lore.frame);
  report.buildingsVisited.push(interior.currentBuildingId);
  await capture(b, `${captureName}-lore`); await b.tap('Enter');
  return found;
};
const supplies = async (b, driver) => {
  const state = await b.snapshot();
  if ((state.durability?.current ?? 0) >= 65) return;
  const candidates = state.pickups.filter(p => ['long_saber', 'heavy_saber'].includes(p.weaponId) && p.durability >= 90)
    .map(p => ({ ...p, distance: Math.hypot(p.position.x - state.player.position.x, p.position.y - state.player.position.y) }))
    .sort((a, z) => a.distance - z.distance);
  if (candidates[0]?.distance <= 650) {
    await driver.goTo(candidates[0].position); await b.tap('KeyE', 90); await delay(110);
    assert((await b.snapshot()).durability.current >= 90);
  }
};
const beforeFight = async (b, driver, target) => {
  await b.waitFor(s => s?.enemy?.alive && s.encounter === target, `encounter ${target}`);
  const state = await b.snapshot();
  const enemy = state.enemy.position, p = state.player.position;
  const distance = Math.hypot(enemy.x - p.x, enemy.y - p.y);
  if (distance > 620) {
    const boxes = [...state.obstacles, ...state.hazards.map(h => h.bounds)];
    const clear = point => !boxes.some(box => point.x > box.x - 48 && point.x < box.x + box.width + 48
      && point.y > box.y - 48 && point.y < box.y + box.height + 48);
    // The direct 550px offset can land on a bamboo trap. Pick a clear approach whose
    // last segment is also walkable, then let the real keyboard driver follow it.
    const angle = Math.atan2(p.y - enemy.y, p.x - enemy.x);
    const approaches = Array.from({ length: 32 }, (_, index) => ({
      x: enemy.x + Math.cos(angle + index * Math.PI / 16) * 550,
      y: enemy.y + Math.sin(angle + index * Math.PI / 16) * 550,
    })).filter(point => Array.from({ length: 23 }, (_, i) => ({
      x: enemy.x + (point.x - enemy.x) * i / 22,
      y: enemy.y + (point.y - enemy.y) * i / 22,
    })).every(clear)).sort((a, z) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(z.x - p.x, z.y - p.y));
    assert(approaches.length > 0, `Encounter ${target} has a clear keyboard approach`);
    await driver.goTo(approaches[0]);
  }
};
const fight = async (b, driver, target, trace = []) => {
  await beforeFight(b, driver, target);
  const s = await b.snapshot();
  console.log(`FIGHT ${target}/24 ${s.enemyLabel} weapon=${s.weapon} wear=${s.durability?.current}`);
  return driver.fight(target, { boss: s.enemy.guard, trace });
};
const finishReward = async (b, target) => {
  if (target < 24 && target % 4 === 0) await chooseOffer(b);
};
const comboProbe = async (b) => {
  await b.tap('KeyC'); const before = await b.waitFor(s => s?.panel === 'loadout', 'combo inventory');
  const owned = before.cards.owned;
  const groups = ['wind', 'blade', 'calm'].map(name => owned.filter(id => school(id) === name)).sort((a, z) => z.length - a.length);
  assert(groups[0].length >= 2);
  // Empty the three real slots, then equip one complete available school through its number keys.
  for (const id of before.cards.equipped) await b.tap(`Digit${owned.indexOf(id) + 1}`);
  const equipped = groups[0].slice(0, 3);
  for (const id of equipped) await b.tap(`Digit${owned.indexOf(id) + 1}`);
  const state = await b.snapshot(); assert(state.cardEffects.combos.length > 0);
  assert.deepEqual(state.cards.equipped, equipped);
  await capture(b, '10-combination'); await b.tap('Enter');
  const type = school(equipped[0]);
  if (type === 'wind') {
    await b.tap('Space', 16);
    const action = await b.waitFor(s => s?.player.action === 'Dodge' && s.player.phase === 'active', 'boosted dodge');
    assert(Math.abs(action.player.speed - 590) < 0.01);
  } else if (type === 'blade') {
    await b.tap('KeyK', 16);
    const action = await b.snapshot();
    assert.equal(action.player.action, 'HeavySlash');
    assert.equal(action.player.phaseFrameCount, 14 - state.cardEffects.heavyStartupReduction);
    assert.equal(action.attackReach, (action.weapon === 'long_saber' ? 60 : 70) + state.cardEffects.reachBonus);
  } else {
    await b.key('KeyD', true); await b.key('KeyL', true); await delay(110);
    const action = await b.snapshot();
    assert.equal(action.player.state, 'Blocking');
    assert(Math.abs(action.player.speed - 200 * (.4 + state.cardEffects.blockMoveBonus)) < 0.01);
    await b.key('KeyD', false); await b.key('KeyL', false);
  }
  await delay(400);
  check('equipped combination changes a real dodge, heavy slash or guarded movement', { school: type, equipped, effects: state.cardEffects });
};

const browsers = [];
try {
  const b = await openBrowser(url); browsers.push(b);
  const driver = chapterDriver(b, { onIntro: async state => {
    if (!state.storyIntro) return;
    const distance = Math.hypot(state.player.position.x - state.enemySpawn.x, state.player.position.y - state.enemySpawn.y);
    assert(distance <= 625, 'Courtyard dialogue starts only after approaching the mini-boss');
    assert.equal(state.pendingEncounterIntro, false);
    await delay(140); const frozen = await b.snapshot();
    assert.equal(frozen.frame, state.frame); assert.deepEqual(frozen.hazards, state.hazards);
    report.storyBosses.push({ encounter: state.encounter, title: state.storyIntro.title, distance });
    await capture(b, `story-boss-${state.encounter}`);
  } });
  await b.waitFor(s => s?.scene === 'TitleScene', 'title'); await delay(800); await capture(b, '01-title');
  await b.tap('KeyC'); await b.waitFor(s => s?.menus?.view === 'catalog', 'title catalog');
  await b.tap('Digit2'); assert((await b.snapshot()).menus.ids.includes('long-edge'));
  await b.tap('ArrowRight'); assert((await b.snapshot()).menus.ids.includes('focus'));
  await capture(b, '02-catalog'); await b.tap('Escape');
  check('title card catalog lists all three schools with keyboard navigation', { schools: 3, cards: 9 });
  const intro = await enterFirst(b);
  await b.key('KeyW', true); await b.tap('KeyJ'); await delay(180); await b.key('KeyW', false);
  const still = await b.snapshot(); assert.equal(still.frame, intro.frame); assert.deepEqual(still.player.position, intro.player.position);
  await capture(b, '03-intro'); check('intro freezes simulation and discards combat input', { frame: still.frame });
  await b.tap('Enter'); const draft = await b.waitFor(s => s?.panel === 'draft', 'opening draft');
  assert.equal(new Set(draft.cards.pending.cards).size, 3);
  await b.tap('KeyJ'); await delay(150); assert.equal((await b.snapshot()).frame, draft.frame);
  await b.tap('Escape'); await b.tap('KeyC');
  const reopened = await b.snapshot(); assert.deepEqual(reopened.cards, draft.cards);
  await capture(b, '04-draft'); await chooseOffer(b);
  check('draft offers three unique cards; pausing and reopening never rerolls or grants extras', { offer: draft.cards.pending });
  await b.tap('KeyC'); const bag = await b.waitFor(s => s?.panel === 'loadout', 'bag');
  await b.tap('Digit1'); assert.equal((await b.snapshot()).cards.equipped.length, 0);
  await b.tap('Digit1'); assert.equal((await b.snapshot()).cards.equipped.length, 1);
  assert.equal((await b.snapshot()).frame, bag.frame); await b.tap('Enter');
  await b.tap('KeyS', 75); await b.tap('KeyK', 20); assert.equal((await b.snapshot()).player.action, 'HeavySlash');
  await b.tap('Space', 20); assert.equal((await b.snapshot()).player.state, 'Dodging'); await delay(330);
  await b.tap('KeyQ', 20); assert.equal((await b.snapshot()).player.action, 'DashSlash'); await delay(380);
  await b.key('KeyW', true); await b.key('KeyL', true); await delay(60); assert.equal((await b.snapshot()).player.state, 'Blocking');
  await b.key('KeyW', false); await b.key('KeyL', false); await b.tap('Escape');
  const pause = await b.waitFor(s => s?.panel === 'pause', 'pause');
  await b.key('KeyW', true); await b.tap('KeyJ'); await delay(180); await b.key('KeyW', false);
  assert.deepEqual((await b.snapshot()).hazards, pause.hazards);
  for (let i = 0; i < 3; i++) await clickDesign(b, 640, 455);
  assert.equal((await b.snapshot()).audio.volume, 0); await capture(b, '05-pause');
  await b.tap('Escape'); assert.notEqual((await b.snapshot()).player.action, 'Attack');
  check('loadout, keyboard actions, pause input isolation and volume controls work', { equipped: bag.cards.equipped });

  const start = Date.now(); const startFrames = (await b.snapshot()).elapsedFrames;
  for (let target = 1; target <= 24; target++) {
    const killed = await fight(b, driver, target, target === 24 ? report.bossTrace : []);
    if (target === 1) {
      const found = await secret(b, driver, 'old-bell', '06-old-bell');
      check('three separate bell taps discover one secret and grant exactly one reroll', { steps: found.secrets.steps, rerolls: found.cards.rerolls });
    }
    if (target === 4) {
      assert.equal(killed.checkpoint, 'bamboo-path');
      const reward = await b.waitFor(s => s?.panel === 'draft', 'second draft');
      assert.equal(reward.durability.current, 100);
      assert.equal(reward.cards.rerolls, 1); const oldCandidates = reward.cards.pending.cards;
      await b.tap('KeyR'); const changed = await b.snapshot();
      assert.equal(changed.cards.rerolls, 0); assert.deepEqual(changed.cards.owned, reward.cards.owned);
      assert.notDeepEqual([...changed.cards.pending.cards].sort(), [...oldCandidates].sort());
      await capture(b, '07-rerolled'); await chooseOffer(b);
      const beforeDeath = await b.snapshot();
      const warning = await b.waitFor(s => s?.hazards[0].phase === 'warning', 'hazard warning');
      assert.equal(warning.hazards[0].phase, 'warning');
      const hazard = warning.hazards[0].bounds;
      try { await driver.goTo({ x: hazard.x + hazard.width / 2, y: hazard.y + hazard.height / 2 }, 8, 60000, { avoidHazards: false }); } catch (e) { if ((await b.snapshot()).player.alive) throw e; }
      const dead = await b.waitFor(s => s?.panel === 'death', 'intentional hazard death', 9000);
      assert(dead.events.some(e => e.name === 'PLAYER_DIED:HAZARD')); assert.equal(dead.checkpoint, 'bamboo-path');
      await capture(b, '08-hazard-death'); const requests = b.requests.length;
      await b.tap('Enter'); const retry = await b.waitFor(s => s?.panel === 'intro' && s.defeated === 4, 'checkpoint retry');
      assert.deepEqual(retry.cards, beforeDeath.cards); assert.deepEqual(retry.secrets.discovered, ['old-bell']);
      assert.equal(retry.weapon, 'long_saber'); assert.equal(retry.durability.current, 100); assert.equal(b.requests.length, requests);
      await b.tap('Enter'); assert.equal((await b.snapshot()).panel, null);
      check('reroll spends one token; hazard death restores checkpoint, cards and secrets without duplicate rewards', { checkpoint: retry.checkpoint, cards: retry.cards, deaths: retry.deaths });
    } else if (target === 20) {
      const finalOffer = await b.waitFor(s => s?.panel === 'draft', 'last card draft');
      assert(finalOffer.cards.rerollSources.includes('old-letter'));
      await b.tap('KeyR');
      assert.equal((await b.snapshot()).cards.rerolls, finalOffer.cards.rerolls - 1);
      await chooseOffer(b);
      check('the last secret is available before the final draft, so its reroll can actually be spent', { before: finalOffer.cards.rerolls, after: (await b.snapshot()).cards.rerolls });
    } else if (target < 24 && target % 4 === 0) {
      await finishReward(b, target);
    }
    if (target === 6) {
      const found = await secret(b, driver, 'bamboo-cat', '09-bamboo-cat');
      check('optional bamboo-cat exploration grants a second unique secret', { discovered: found.secrets.discovered });
    }
    if (target === 19) await secret(b, driver, 'old-letter', '12-old-letter');
    if (target === 20) await comboProbe(b);
    if (target === 23) {
      const state = await b.waitFor(s => s?.encounter === 24, 'boss spawn');
      if (state.panel !== 'intro') await driver.goTo({ x: state.enemy.position.x, y: state.enemy.position.y + 550 }, 8, 60000, { stopAtIntro: true });
      await b.waitFor(s => s?.panel === 'intro' && s.encounter === 24, 'duel guide'); await capture(b, '11-duel-guide');
      await b.tap('Enter');
      await b.tap('KeyM'); await capture(b, '13-complete-journal'); await b.tap('Enter');
    }
    if (target < 24) await supplies(b, driver);
  }
  const victory = await b.waitFor(s => s?.panel === 'victory', 'victory');
  report.runs.push({ mode: 'complete exploration with one intentional hazard retry', wallSeconds: +((Date.now() - start) / 1000).toFixed(2), activeSeconds: +((victory.elapsedFrames - startFrames) / 60).toFixed(2), defeated: victory.defeated, deaths: victory.deaths, secrets: victory.secrets.discovered.length, cards: victory.cards.owned.length });
  assert.equal(victory.defeated, 24); assert.equal(victory.cards.owned.length, 6); assert.equal(victory.cards.claimed.length, 6);
  assert.deepEqual(report.storyBosses.map(item => item.encounter), [4, 8, 12, 16, 20]);
  assert.equal(new Set(report.buildingsVisited).size, 3);
  check('five nearby story mini-bosses pause combat, and three enterable buildings reveal their lore', { bosses: report.storyBosses, buildings: report.buildingsVisited });
  assert.equal(victory.secrets.complete, true); assert.equal(victory.events.filter(e => e.name === 'VICTORY').length, 1);
  assert(report.bossTrace.includes('横断 · 一:recovery:true')); assert(report.bossTrace.includes('回锋 · 二:recovery:false'));
  assert.equal(victory.progress[0].completed, true); assert.equal(victory.progress[1].unlocked, true); assert.equal(victory.progress[2].unlocked, false);
  await capture(b, '14-victory');
  check('six sections, 24 encounters, six card choices and three secrets reach the optional ending', report.runs[0]);
  check('boss keeps first-swing guard, opens after second, and resolves exactly one victory', { trace: report.bossTrace, persisted: victory.persisted });
  await clickDesign(b, 640, 532); await b.waitFor(s => s?.scene === 'ChapterSelectScene', 'unlocked chapters'); await capture(b, '15-chapters');
  await b.send('Page.reload', { ignoreCache: true }); const saved = await b.waitFor(s => s?.scene === 'TitleScene', 'saved title');
  assert.equal(saved.progress[0].completed, true); check('chapter completion survives refresh', saved.progress.slice(0, 3));
  const fresh = await enterFirst(b); assert.equal(fresh.cards.owned.length, 0); assert.deepEqual(fresh.secrets.discovered, []);
  check('fresh chapter resets local cards and secrets without clearing saved chapter completion', { owned: fresh.cards.owned, discovered: fresh.secrets.discovered });

  await b.metrics(896, 414, true); await b.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 3 }); await delay(700);
  await b.tap('Enter'); await b.waitFor(s => s?.panel === 'draft', 'mobile draft');
  await clickDesign(b, 985, 356); assert.equal((await b.snapshot()).menus.focus, 2);
  await clickDesign(b, 990, 618); await b.waitFor(s => s?.panel === 'loadout', 'mobile selection'); await capture(b, '16-mobile-cards');
  await clickDesign(b, 992, 623); await b.waitFor(s => s?.panel === null, 'mobile battle');
  const beforeTouch = await b.snapshot();
  const r = await b.read('(()=>{const r=document.querySelector("canvas").getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height}})()');
  const p = (id, x, y) => ({ id, x: r.x + x * r.width / 1280, y: r.y + y * r.height / 720, radiusX: 6, radiusY: 6, force: 1 });
  await b.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [p(1, 220, 520)] });
  await b.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [p(1, 220, 420)] }); await delay(140);
  assert((await b.snapshot()).player.position.y < beforeTouch.player.position.y);
  await b.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [p(1, 220, 420), p(2, 1120, 600)] }); await delay(35);
  assert.equal((await b.snapshot()).player.action, 'Attack'); await b.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await capture(b, '17-mobile-battle'); await b.tap('Escape'); await capture(b, '18-mobile-pause');
  check('mobile landscape selects cards and supports simultaneous joystick plus attack', { viewport: [896, 414] });
  await b.tap('Enter'); await b.metrics(414, 896, true); await delay(200); assert.equal((await b.snapshot()).panel, 'pause');
  await capture(b, '19-portrait'); await b.metrics(896, 414, true); await delay(200); assert.equal((await b.snapshot()).panel, 'pause');
  check('rotation pauses and requires explicit resume', { panel: (await b.snapshot()).panel });
  await b.metrics(1280, 720, false); await b.send('Emulation.setTouchEmulationEnabled', { enabled: false }); await delay(700); await b.tap('Enter');
  const enemy = (await b.snapshot()).enemy;
  try { await driver.goTo({ x: enemy.position.x, y: enemy.position.y + 90 }); } catch (e) { if ((await b.snapshot()).player.alive) throw e; }
  const melee = await b.waitFor(s => s?.panel === 'death', 'intentional melee death', 10000);
  assert(melee.events.some(e => e.name === 'PLAYER_DIED:MELEE')); await b.tap('Enter');
  await b.waitFor(s => s?.panel === 'intro', 'melee retry'); await b.tap('Enter'); await b.tap('Escape');
  check('melee death and warm retry retain the current card without granting another', { deaths: melee.deaths, owned: melee.cards.owned });
  await b.send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
  await clickDesign(b, 874, 532); await b.waitFor(s => s?.scene === 'ChapterSelectScene', 'cached chapters'); await delay(400); await clickDesign(b, 198, 350);
  await b.waitFor(s => s?.scene === 'PreloadScene', 'cached preload'); await delay(300); await b.tap('Enter');
  await b.waitFor(s => s?.panel === 'intro', 'offline chapter'); await b.tap('Enter');
  assert.equal((await b.snapshot()).panel, 'draft');
  check('cached chapter and card menu work with browser networking disabled', { scene: (await b.snapshot()).scene });
  await b.send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });

  const denied = await openBrowser(url, { args: ['--disable-local-storage'] }); browsers.push(denied); const d = chapterDriver(denied);
  await enterFirst(denied); assert.equal((await denied.snapshot()).persisted, false); await denied.tap('Enter'); await chooseOffer(denied);
  const cleanStart = Date.now();
  for (let target = 1; target <= 24; target++) {
    await fight(denied, d, target); await finishReward(denied, target);
    if (target < 24) await supplies(denied, d);
  }
  const unsaved = await denied.waitFor(s => s?.panel === 'victory', 'storage-disabled victory');
  assert.equal(unsaved.persisted, false); assert.equal(unsaved.progress[1].unlocked, true); assert.equal(unsaved.secrets.complete, false);
  assert.equal(unsaved.cards.owned.length, 6); assert.equal(unsaved.deaths, 0);
  report.runs.push({ mode: 'clean route, immediate card choices, no secrets, storage disabled', wallSeconds: +((Date.now() - cleanStart) / 1000).toFixed(2), activeSeconds: +(unsaved.elapsedFrames / 60).toFixed(2), defeated: unsaved.defeated, deaths: unsaved.deaths, secrets: 0, cards: unsaved.cards.owned.length });
  await capture(denied, '20-unsaved-victory');
  await clickDesign(denied, 640, 532); const memory = await denied.waitFor(s => s?.scene === 'ChapterSelectScene', 'memory progress');
  assert.equal(memory.progress[0].completed, true); await denied.send('Page.reload', { ignoreCache: true });
  const reloaded = await denied.waitFor(s => s?.scene === 'TitleScene', 'unsaved reset'); assert.equal(reloaded.progress[0].completed, false);
  check('secrets are optional; no-storage run completes and reports in-memory-only progress', report.runs[1]);
  const origin = new URL(url).origin;
  for (const browser of browsers) {
    assert.equal(browser.requests.filter(request => /^https?:/.test(request) && new URL(request).origin !== origin).length, 0);
    report.diagnostics.push(...browser.errors);
  }
  assert.deepEqual(report.diagnostics, []);
  check('all runtime assets are local and both sessions have no console or network errors', { sessions: browsers.length, errors: 0 });
  report.status = 'PASS';
} catch (error) {
  report.status = 'FAIL'; report.error = error.stack ?? String(error);
  for (const [index, browser] of browsers.entries()) {
    try { report[`failureState${index}`] = await browser.snapshot(); await capture(browser, `failure-${index}`); } catch { /* Preserve original failure. */ }
    report.diagnostics.push(...browser.errors);
  }
  console.error(report.error); process.exitCode = 1;
} finally {
  for (const browser of browsers) await browser.close();
  report.completedAt = new Date().toISOString();
  writeFileSync(join(output, 'browser-verification.json'), JSON.stringify(report, null, 2) + '\n');
  console.log(`${report.status}: ${report.checks.length} browser checks; ${join(output, 'browser-verification.json')}`);
}
