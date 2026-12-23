import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openBrowser, delay } from './lib/browser-cdp.mjs';
import { closeAcceptanceBrowsers } from './lib/headless-runtime.mjs';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const output = process.env.ACCEPTANCE_OUTPUT
  ? resolve(process.env.ACCEPTANCE_OUTPUT)
  : join(ROOT, 'tasks/campaign-refactor/evidence/2026-12-23/campaign-d01-d02');
mkdirSync(output, { recursive: true });

const origin = process.env.ACCEPTANCE_URL ?? 'http://127.0.0.1:4179/';
const report = {
  classification: 'Track B D01 lone-city & D02 black-market 2D graybox smoke; NOT M04 production acceptance',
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
  // D01 lone-city smoke
  const ch2Url = new URL(origin);
  ch2Url.searchParams.set('campaignStory', 'lone-city');
  const b2 = await openBrowser(ch2Url.href);
  browsers.push(b2);
  report.launches.push(b2.launchInfo);

  const ch2Init = await b2.waitFor((s) => s?.scene === 'CampaignStoryScene' && s.ready && s.chapterId === 'lone-city' && s.mapRenderer?.status === 'loaded', 'lone-city ready with HD map', 25000);
  assert.equal(ch2Init.mapId, 'lone-city-graybox-v1');
  assert.equal(ch2Init.mapRenderer.tileCount, 16);
  assert.ok(ch2Init.mapRenderer.foregroundFragments > 0);
  assert.equal(ch2Init.gates.find((g) => g.id === 'old-furnace-gate')?.open, false);
  assert.equal(ch2Init.cards.eligibleDraftId, 'ch2-entry-draft');
  check('D01 lone-city boots with closed furnace gate and ch2 entry draft', { start: ch2Init.player.position });
  await capture(b2, '01-lone-city-start');

  const ch2Intro = await holdNorthUntil(b2, (s) => s.phase === 'intro' && s.activeEncounterId === 'xu-zhen');
  assert.equal(ch2Intro.panel, 'intro');
  await capture(b2, '02-lone-city-xu-zhen-intro');
  await b2.tap('Enter', 60);
  const ch2Combat = await b2.waitFor((s) => s.phase === 'combat' && s.activeEncounterId === 'xu-zhen', 'xu-zhen combat', 5000);
  assert.equal(ch2Combat.hazards.length, 2);
  check('D01 lone-city triggers xu-zhen intro and enters rail-quake combat', { hazards: ch2Combat.hazards.length });
  assert.equal(b2.errors.length, 0, `ch2 errors: ${JSON.stringify(b2.errors)}`);

  // D02 black-market smoke
  const ch3Url = new URL(origin);
  ch3Url.searchParams.set('campaignStory', 'black-market');
  const b3 = await openBrowser(ch3Url.href);
  browsers.push(b3);
  report.launches.push(b3.launchInfo);

  const ch3Init = await b3.waitFor((s) => s?.scene === 'CampaignStoryScene' && s.ready && s.chapterId === 'black-market' && s.mapRenderer?.status === 'loaded', 'black-market ready with HD map', 25000);
  assert.equal(ch3Init.mapId, 'black-market-graybox-v1');
  assert.equal(ch3Init.mapRenderer.tileCount, 16);
  assert.ok(ch3Init.mapRenderer.foregroundFragments > 0);
  assert.equal(ch3Init.gates.find((g) => g.id === 'escort-lane-gate')?.open, false);
  assert.equal(ch3Init.cards.eligibleDraftId, 'ch3-entry-draft');
  check('D02 black-market boots with closed escort gate and ch3 entry draft', { start: ch3Init.player.position });
  await capture(b3, '03-black-market-start');

  const ch3Intro = await holdNorthUntil(b3, (s) => s.phase === 'intro' && s.activeEncounterId === 'huang-cheng');
  assert.equal(ch3Intro.panel, 'intro');
  await capture(b3, '04-black-market-huang-cheng-intro');
  await b3.tap('Enter', 60);
  const ch3Combat = await b3.waitFor((s) => s.phase === 'combat' && s.activeEncounterId === 'huang-cheng', 'huang-cheng combat', 5000);
  assert.equal(ch3Combat.hazards.length, 2);
  check('D02 black-market triggers huang-cheng intro and enters scale-pan combat', { hazards: ch3Combat.hazards.length });
  assert.equal(b3.errors.length, 0, `ch3 errors: ${JSON.stringify(b3.errors)}`);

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
