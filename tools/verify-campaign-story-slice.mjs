import assert from 'node:assert/strict';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openBrowser, delay } from './lib/browser-cdp.mjs';
import { closeAcceptanceBrowsers } from './lib/headless-runtime.mjs';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const DEFAULT_OUT = join(ROOT, 'tasks/campaign-refactor/evidence/2026-12-23/campaign-story-slice');
const output = process.env.ACCEPTANCE_OUTPUT ? resolve(process.env.ACCEPTANCE_OUTPUT) : DEFAULT_OUT;
mkdirSync(output, { recursive: true });

const origin = process.env.ACCEPTANCE_URL ?? 'http://127.0.0.1:4179/';
const storyUrl = new URL(origin);
storyUrl.searchParams.set('campaignStory', '1');
const defaultUrl = new URL(origin);

const report = {
  classification: 'Track B 2D graybox vertical slice (B01–B02 + C01 cards/secrets + C02 V2 progress); NOT M04 production map acceptance',
  storyUrl: storyUrl.href,
  defaultUrl: defaultUrl.href,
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
const capture = async (browser, name) => {
  const path = join(output, `${name}.png`);
  await browser.capture(path);
  report.screenshots.push(path);
};

async function holdToward(browser, target, stopPredicate, timeoutMs = 20000) {
  const end = Date.now() + timeoutMs;
  const held = new Set();
  const syncKeys = async (want) => {
    for (const k of [...held]) {
      if (!want.has(k)) { await browser.key(k, false); held.delete(k); }
    }
    for (const k of want) {
      if (!held.has(k)) { await browser.key(k, true); held.add(k); }
    }
  };
  try {
    while (Date.now() < end) {
      const snap = await browser.snapshot();
      if (stopPredicate(snap)) return snap;
      const dx = target.x - snap.player.position.x;
      const dy = target.y - snap.player.position.y;
      const want = new Set();
      if (Math.abs(dx) > 16) want.add(dx > 0 ? 'KeyD' : 'KeyA');
      if (Math.abs(dy) > 16) want.add(dy > 0 ? 'KeyS' : 'KeyW');
      await syncKeys(want);
      await delay(35);
    }
    throw new Error(`Timed out moving toward ${JSON.stringify(target)}; last=${JSON.stringify(await browser.snapshot())}`);
  } finally {
    await syncKeys(new Set());
  }
}

try {
  // 1. Verify production dist/ promotes CampaignStoryScene and still strips DEV-only labs
  const distAssets = join(ROOT, 'dist/assets');
  const jsFiles = readdirSync(distAssets).filter((f) => f.endsWith('.js'));
  assert.ok(jsFiles.length > 0, 'dist/assets must contain built JS');
  const combined = jsFiles.map((file) => readFileSync(join(distAssets, file), 'utf8')).join('\n');
  assert.equal(combined.includes('CampaignStoryScene'), true, 'dist must include promoted CampaignStoryScene');
  assert.equal(combined.includes('CampaignMapTileLabScene'), false, 'dist leaked CampaignMapTileLabScene');
  assert.equal(combined.includes('CampaignMapLabScene'), false, 'dist leaked CampaignMapLabScene');
  check('production dist includes CampaignStoryScene and strips DEV-only labs', { jsFiles });

  // 2. Open ?campaignStory=1 and verify initial state + real HD water-ink map loaded
  const browser = await openBrowser(storyUrl.href);
  browsers.push(browser);
  report.launches.push(browser.launchInfo);

  const initial = await browser.waitFor(
    (s) => s?.scene === 'CampaignStoryScene' && s.ready && s.mapRenderer?.status === 'loaded',
    'story scene and HD water-ink map ready',
    25000,
  );
  assert.equal(initial.mapId, 'blood-night-graybox-v1');
  assert.equal(initial.mapRenderer.tileCount, 16);
  assert.ok(initial.mapRenderer.foregroundFragments > 0);
  assert.equal(initial.gates.find((g) => g.id === 'drainage-gate')?.open, false);
  assert.equal(initial.gates.find((g) => g.id === 'temple-side-gate')?.open, false);
  assert.equal(initial.cards.eligibleDraftId, 'entry-draft');
  assert.equal(initial.campaignProgress.continueChapterId, 'blood-night');
  check('story slice boots cleanly with 16 HD ink tiles, occlusion, closed gates, and entry draft', {
    start: initial.player.position,
    checkpoint: initial.checkpoint,
    mapRenderer: initial.mapRenderer,
  });
  await capture(browser, '01-start');

  // 3. Open entry draft via KeyC, pick card #1 via Digit1
  await browser.tap('KeyC', 60);
  const draftSnap = await browser.waitFor((s) => s.panel === 'cards' && s.cards.pending?.nodeId === 'entry-draft', 'entry draft opened', 5000);
  assert.equal(draftSnap.cards.pending.cards.length, 3);
  await capture(browser, '02-entry-draft');
  const firstPick = draftSnap.cards.pending.cards[0];
  await browser.tap('Digit1', 60);
  const afterPick = await browser.waitFor((s) => s.panel === null && s.cards.owned.includes(firstPick), 'entry card picked', 5000);
  assert.equal(afterPick.cards.owned.length, 1);
  assert.equal(afterPick.cards.equipped.length, 1);
  assert.deepEqual(afterPick.cards.claimedDraftIds, ['entry-draft']);
  check('entry draft opens via KeyC and equips selected card via Digit1', { picked: firstPick });

  // 4. Walk north into south-gate trigger -> intro freezes elapsedFrames
  const introSnap = await holdToward(
    browser,
    { x: 4096, y: 6450 },
    (s) => s.phase === 'intro' && s.activeEncounterId === 'luo-hui',
    15000,
  );
  assert.equal(introSnap.panel, 'intro');
  const framesAtIntro = introSnap.elapsedFrames;
  await delay(250);
  assert.equal((await browser.snapshot()).elapsedFrames, framesAtIntro, 'intro must freeze elapsedFrames');
  check('walking into south-gate triggers luo-hui intro and freezes clock', { framesAtIntro });

  // 5. Confirm intro -> combat starts; pause freezes clock
  await browser.tap('Enter', 60);
  const combatSnap = await browser.waitFor((s) => s.phase === 'combat' && s.panel === null, 'combat started', 5000);
  await browser.tap('Escape', 60);
  const pausedSnap = await browser.waitFor((s) => s.panel === 'pause', 'pause opened', 5000);
  const framesAtPause = pausedSnap.elapsedFrames;
  await delay(250);
  assert.equal((await browser.snapshot()).elapsedFrames, framesAtPause, 'pause must freeze elapsedFrames');
  await capture(browser, '03-pause-frozen');
  await browser.tap('Escape', 60);
  await browser.waitFor((s) => s.panel === null && s.phase === 'combat', 'pause resumed', 5000);
  check('pause freezes combat clock and resumes cleanly', { framesAtPause, combatEnemy: combatSnap.enemy?.state });

  // 6. Defeat luo-hui via real keyboard movement + KeyJ (sidestepping active doorway hazard)
  let outcomeSnap = null;
  let lastFightSnap = null;
  const fightEnd = Date.now() + 40000;
  while (Date.now() < fightEnd && !outcomeSnap) {
    const snap = await browser.snapshot();
    lastFightSnap = snap;
    if (snap.phase === 'outcome') {
      outcomeSnap = snap;
      break;
    }
    if (snap.panel === 'death') {
      await browser.tap('Enter', 60);
      await browser.waitFor((s) => s.ready && s.panel === null, 'retry after death', 5000);
      continue;
    }
    if (snap.panel === 'intro') {
      await browser.tap('Enter', 60);
      await delay(80);
      continue;
    }
    if (snap.phase === 'idle') {
      await holdToward(browser, { x: 4096, y: 6350 }, (s) => s.phase !== 'idle', 8000);
      continue;
    }
    if (snap.enemy && snap.enemy.alive) {
      const hazard = snap.hazards[0];
      const hazardUnsafe = hazard && hazard.phase !== 'dormant';
      const belowHazard = snap.player.position.y > 6470;
      const inHazardBand = snap.player.position.y >= 6340 && snap.player.position.y <= 6490 && Math.abs(snap.player.position.x - 4096) < 180;
      const dx = snap.enemy.position.x - snap.player.position.x;
      const dy = snap.enemy.position.y - snap.player.position.y;
      const dist = Math.hypot(dx, dy);
      // Wait cleanly outside doorway sweep until hazard turns dormant
      if (hazardUnsafe && (belowHazard && snap.player.position.y < 6560)) {
        await delay(90);
        continue;
      }
      if (hazardUnsafe && inHazardBand) {
        await browser.key('KeyW', true);
        await delay(180);
        await browser.key('KeyW', false);
        continue;
      }
      if (dist <= 80) {
        await browser.tap('KeyJ', 50);
        await delay(110);
      } else {
        const keys = [];
        if (Math.abs(dx) > 10) keys.push(dx > 0 ? 'KeyD' : 'KeyA');
        if (Math.abs(dy) > 10) keys.push(dy > 0 ? 'KeyS' : 'KeyW');
        for (const k of keys) await browser.key(k, true);
        await delay(95);
        for (const k of keys) await browser.key(k, false);
      }
    } else {
      await delay(50);
    }
  }
  assert.ok(outcomeSnap, `must reach outcome phase after defeating luo-hui via real inputs; last=${JSON.stringify(lastFightSnap)}`);
  assert.equal(outcomeSnap.gates.find((g) => g.id === 'drainage-gate')?.open, false);
  assert.equal(outcomeSnap.grantedRewardIds.length, 0);
  await capture(browser, '04-luo-hui-outcome-gate-closed');
  check('defeating luo-hui enters outcome while drainage gate stays closed', {
    deaths: outcomeSnap.deaths,
    checkpoint: outcomeSnap.checkpoint.id,
  });

  // 7. Commit outcome -> opens drainage gate, grants fixed card hold-the-gate once
  await browser.tap('Enter', 60);
  const afterCommit = await browser.waitFor((s) => s.phase === 'idle' && s.panel === null, 'outcome committed', 5000);
  assert.equal(afterCommit.gates.find((g) => g.id === 'drainage-gate')?.open, true);
  assert.ok(afterCommit.committedFacts.includes('drainage-open'));
  assert.deepEqual(afterCommit.grantedRewardIds, ['luo-hui-fixed-reward']);
  assert.ok(afterCommit.cards.owned.includes('hold-the-gate'));
  assert.equal(afterCommit.cards.owned.length, 2);
  assert.equal(afterCommit.checkpoint.id, 'gate-respite');
  check('committing outcome unlocks drainage gate and grants fixed Boss card once', {
    owned: afterCommit.cards.owned,
    equipped: afterCommit.cards.equipped,
  });

  // 8. Re-enter trigger -> no re-trigger or duplicate reward
  await holdToward(browser, { x: 4096, y: 6200 }, (s) => Math.hypot(s.player.position.x - 4096, s.player.position.y - 6200) <= 60, 10000);
  const reenter = await browser.snapshot();
  assert.equal(reenter.phase, 'idle');
  assert.deepEqual(reenter.grantedRewardIds, ['luo-hui-fixed-reward']);
  assert.equal(reenter.cards.owned.length, 2);
  check('re-entering resolved luo-hui trigger does not duplicate rewards or cards', reenter.player.position);

  // 9. Walk east through opened drainage gate & discover bamboo-cat secret (KeyF -> +1 reroll)
  await holdToward(browser, { x: 5850, y: 6200 }, (s) => s.player.position.x >= 5780, 18000);
  const atSecret = await holdToward(browser, { x: 5850, y: 6550 }, (s) => s.secrets.nearbyId === 'bamboo-cat', 12000);
  assert.equal(atSecret.secrets.nearbyId, 'bamboo-cat');
  await browser.tap('KeyF', 60);
  const secretSnap = await browser.waitFor((s) => s.panel === 'secret' && s.secrets.discovered.includes('bamboo-cat'), 'bamboo-cat discovered', 5000);
  assert.equal(secretSnap.cards.rerolls, 1);
  await capture(browser, '05-secret-discovered');
  await browser.tap('Enter', 60);
  await browser.waitFor((s) => s.panel === null, 'secret panel closed', 5000);
  check('bamboo-cat secret discovered via KeyF and grants reroll token', {
    discovered: secretSnap.secrets.discovered,
    rerolls: secretSnap.cards.rerolls,
  });

  // 10. Open second draft (after-luo-hui), reroll via KeyE, pick card #1
  await browser.tap('KeyC', 60);
  const draft2 = await browser.waitFor((s) => s.panel === 'cards' && s.cards.pending?.nodeId === 'after-luo-hui', 'second draft opened', 5000);
  const beforeReroll = [...draft2.cards.pending.cards];
  await browser.tap('KeyE', 60);
  const afterReroll = await browser.waitFor((s) => s.cards.pending?.rerolled === true, 'draft rerolled', 5000);
  assert.equal(afterReroll.cards.rerolls, 0);
  assert.notDeepEqual(afterReroll.cards.pending.cards, beforeReroll);
  await browser.tap('Digit1', 60);
  const afterPick2 = await browser.waitFor((s) => s.panel === null && s.cards.owned.length === 3, 'second draft card picked', 5000);
  check('second draft rerolls via KeyE and picks 3rd equipped card', {
    owned: afterPick2.cards.owned,
    combos: afterPick2.cards.combos,
  });

  // 11. Two consecutive checkpoint retries preserve exact cards, secrets, and facts
  await browser.tap('KeyR', 60);
  await delay(300);
  const retry1 = await browser.waitFor((s) => s?.scene === 'CampaignStoryScene' && s.ready, 'retry 1 ready', 5000);
  await browser.tap('KeyR', 60);
  await delay(300);
  const retry2 = await browser.waitFor((s) => s?.scene === 'CampaignStoryScene' && s.ready, 'retry 2 ready', 5000);
  assert.deepEqual(retry2.cards.owned, afterPick2.cards.owned);
  assert.deepEqual(retry2.cards.equipped, afterPick2.cards.equipped);
  assert.equal(retry2.cards.rerolls, 0);
  assert.ok(retry2.secrets.discovered.includes('bamboo-cat'));
  assert.ok(retry2.committedFacts.includes('drainage-open'));
  assert.equal(retry1.checkpoint.id, 'gate-respite');
  check('two consecutive retries preserve exact cards, secrets, and facts', {
    owned: retry2.cards.owned,
    checkpoint: retry2.checkpoint.id,
  });

  // 12. Verify real touch joystick input moves player
  const r = await browser.read('(()=>{const r=document.querySelector("canvas").getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height}})()');
  const startX = r.x + 220 * r.width / 1280;
  const startY = r.y + 520 * r.height / 720;
  const beforeTouch = await browser.snapshot();
  await browser.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: startX, y: startY, id: 1 }] });
  await delay(60);
  await browser.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: startX + 70, y: startY, id: 1 }] });
  await delay(350);
  await browser.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  const afterTouch = await browser.snapshot();
  assert.ok(afterTouch.player.position.x > beforeTouch.player.position.x + 20, 'touch joystick must move player east');
  check('touch joystick moves player cleanly', { before: beforeTouch.player.position, after: afterTouch.player.position });

  assert.equal(browser.errors.length, 0, `unexpected browser diagnostics: ${JSON.stringify(browser.errors)}`);

  // 13. Verify default URL still opens legacy TitleScene
  const titleBrowser = await openBrowser(defaultUrl.href);
  browsers.push(titleBrowser);
  report.launches.push(titleBrowser.launchInfo);
  const titleSnap = await titleBrowser.waitFor((s) => s?.scene === 'TitleScene', 'legacy TitleScene', 10000);
  assert.equal(titleBrowser.errors.length, 0, `title errors: ${JSON.stringify(titleBrowser.errors)}`);
  check('default URL still boots legacy TitleScene with zero diagnostics', { scene: titleSnap.scene });

  report.status = 'PASS';
} catch (error) {
  report.status = 'FAIL';
  report.error = error?.stack ?? String(error);
  console.error(report.error);
  process.exitCode = 1;
} finally {
  for (const b of browsers) {
    if (b.errors?.length) report.diagnostics.push(...b.errors);
  }
  await closeAcceptanceBrowsers(browsers, report);
  writeFileSync(join(output, 'verification.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ status: report.status, checks: report.checks.length, diagnostics: report.diagnostics.length, output }));
}
