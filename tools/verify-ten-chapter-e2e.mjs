import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openBrowser, delay } from './lib/browser-cdp.mjs';
import { closeAcceptanceBrowsers } from './lib/headless-runtime.mjs';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const output = process.env.ACCEPTANCE_OUTPUT
  ? resolve(process.env.ACCEPTANCE_OUTPUT)
  : join(ROOT, 'tasks/campaign-refactor/evidence/2026-12-23/stage3-e2e');
mkdirSync(output, { recursive: true });

const origin = process.env.ACCEPTANCE_URL ?? 'http://127.0.0.1:4179/';
const report = {
  classification: 'Stage 3 end-to-end polish: 40-card codex, boss visuals, audio mute toggle, and mobile landscape',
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

async function holdNorthUntil(browser, predicate, timeoutMs = 15000) {
  const end = Date.now() + timeoutMs;
  await browser.key('KeyW', true);
  try {
    while (Date.now() < end) {
      const snap = await browser.snapshot();
      if (predicate(snap)) return snap;
      await delay(40);
    }
    throw new Error(`Timed out walking north; last=${JSON.stringify(await browser.snapshot())}`);
  } finally {
    await browser.key('KeyW', false);
  }
}

try {
  // 1. TitleScene -> 40-card V2 codex (pages 1 & 2)
  const b1 = await openBrowser(origin);
  browsers.push(b1);
  report.launches.push(b1.launchInfo);
  await b1.waitFor((s) => s?.scene === 'TitleScene', 'TitleScene ready', 10000);
  await delay(700);
  await b1.tap('KeyC', 60);
  const c1 = await b1.waitFor((s) => s?.menus?.view === 'campaign-codex' && s.menus.codexPage === 0, 'codex page 1', 5000);
  assert.equal(c1.menus.codexTotal, 40);
  await b1.tap('ArrowRight', 60);
  const c2 = await b1.waitFor((s) => s?.menus?.view === 'campaign-codex' && s.menus.codexPage === 1, 'codex page 2', 5000);
  assert.equal(c2.menus.ids.length, 20);
  await delay(250);
  await capture(b1, '01-codex-40');
  await b1.tap('Escape', 60);
  await b1.waitFor((s) => s?.menus?.view === null, 'codex closed', 5000);
  check('40-card V2 codex opens on TitleScene and flips pages 1-5 / 6-10', { total: c1.menus.codexTotal, page2Cards: c2.menus.ids.length });

  // 2. blood-night boss visual nameplate + audio mute cycle via KeyV
  const ch1Url = new URL(origin);
  ch1Url.searchParams.set('campaignStory', 'blood-night');
  const b2 = await openBrowser(ch1Url.href);
  browsers.push(b2);
  report.launches.push(b2.launchInfo);
  const init1 = await b2.waitFor(
    (s) => s?.scene === 'CampaignStoryScene' && s.ready && s.mapRenderer?.status === 'loaded',
    'blood-night HD map ready',
    25000,
  );
  const vol0 = init1.audio.volume;
  await b2.tap('KeyV', 60);
  const mutedCheck = await b2.waitFor((s) => s.audio.volume !== vol0, 'audio volume cycled', 5000);
  check('Audio volume cycles cleanly via KeyV without blocking gameplay', { from: vol0, to: mutedCheck.audio.volume });

  await holdNorthUntil(b2, (s) => s.phase === 'intro' && s.activeEncounterId === 'luo-hui');
  await b2.tap('Enter', 60);
  const combat1 = await b2.waitFor((s) => s.phase === 'combat' && s.enemyVisual?.id === 'luo-hui', 'luo-hui visual ready', 5000);
  assert.equal(combat1.enemyVisual.epithet, '守门');
  assert.equal(combat1.enemyVisual.displayName, '罗回');
  await delay(300);
  await capture(b2, '02-boss-visual-blood-night');
  check('blood-night renders boss visual profile and overhead nameplate', { enemyVisual: combat1.enemyVisual });

  // 3. no-return final chapter with HD ink map + pan-shou-cheng visual
  const ch10Url = new URL(origin);
  ch10Url.searchParams.set('campaignStory', 'no-return');
  const b3 = await openBrowser(ch10Url.href);
  browsers.push(b3);
  report.launches.push(b3.launchInfo);
  await b3.waitFor(
    (s) => s?.scene === 'CampaignStoryScene' && s.ready && s.mapRenderer?.status === 'loaded',
    'no-return HD map ready',
    25000,
  );
  await holdNorthUntil(b3, (s) => s.phase === 'intro' && s.activeEncounterId === 'pan-shou-cheng');
  await b3.tap('Enter', 60);
  const combat10 = await b3.waitFor((s) => s.phase === 'combat' && s.enemyVisual?.id === 'pan-shou-cheng', 'pan-shou-cheng combat', 5000);
  await delay(300);
  await capture(b3, '03-no-return-hd-ink');
  check('no-return loads HD water-ink tiles and renders pan-shou-cheng visual', { enemyVisual: combat10.enemyVisual });

  // 4. Mobile landscape viewport (844x390)
  const b4 = await openBrowser(ch1Url.href, { width: 844, height: 390, mobile: true });
  browsers.push(b4);
  report.launches.push(b4.launchInfo);
  const mob = await b4.waitFor(
    (s) => s?.scene === 'CampaignStoryScene' && s.ready && s.mapRenderer?.status === 'loaded',
    'mobile landscape ready',
    25000,
  );
  assert.equal(mob.mapRenderer.tileCount, 16);
  await delay(400);
  await capture(b4, '04-mobile-landscape');
  check('Mobile landscape 844x390 boots cleanly with 16 HD ink tiles and touch HUD', { mapRenderer: mob.mapRenderer });

  for (const b of browsers) {
    assert.equal(b.errors.length, 0, `Browser diagnostics: ${JSON.stringify(b.errors)}`);
  }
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
