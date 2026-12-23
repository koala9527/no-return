import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openBrowser, delay } from './lib/browser-cdp.mjs';
import { closeAcceptanceBrowsers } from './lib/headless-runtime.mjs';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const output = process.env.ACCEPTANCE_OUTPUT
  ? resolve(process.env.ACCEPTANCE_OUTPUT)
  : join(ROOT, 'tasks/campaign-refactor/evidence/2026-12-23/campaign-e01-e03');
mkdirSync(output, { recursive: true });

const origin = process.env.ACCEPTANCE_URL ?? 'http://127.0.0.1:4179/';
const report = {
  classification: 'Track B E01/E02/E03 2D graybox smoke; NOT M04 production acceptance',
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

const cases = [
  { chapterId: 'northern-wastes', mapId: 'northern-wastes-graybox-v1', gate: 'pasture-corral-gate', boss: 'wu-er-qin', draft: 'ch4-entry-draft', shot: '01-northern-wastes' },
  { chapterId: 'imperial-city', mapId: 'imperial-city-graybox-v1', gate: 'archive-bronze-gate', boss: 'lu-xun', draft: 'ch5-entry-draft', shot: '02-imperial-city' },
  { chapterId: 'sunken-ferry', mapId: 'sunken-ferry-graybox-v1', gate: 'sluice-bank-gate', boss: 'qiao-lan', draft: 'ch6-entry-draft', shot: '03-sunken-ferry' },
];

try {
  for (const c of cases) {
    const url = new URL(origin);
    url.searchParams.set('campaignStory', c.chapterId);
    const b = await openBrowser(url.href);
    browsers.push(b);
    report.launches.push(b.launchInfo);

    const init = await b.waitFor((s) => s?.scene === 'CampaignStoryScene' && s.ready && s.chapterId === c.chapterId && s.mapRenderer?.status === 'loaded', `${c.chapterId} ready with HD map`, 25000);
    assert.equal(init.mapId, c.mapId);
    assert.equal(init.mapRenderer.tileCount, 16);
    assert.ok(init.mapRenderer.foregroundFragments > 0);
    assert.equal(init.gates.find((g) => g.id === c.gate)?.open, false);
    assert.equal(init.cards.eligibleDraftId, c.draft);
    check(`${c.chapterId} boots cleanly with closed gate and entry draft`, { start: init.player.position });

    const intro = await holdNorthUntil(b, (s) => s.phase === 'intro' && s.activeEncounterId === c.boss);
    assert.equal(intro.panel, 'intro');
    await capture(b, `${c.shot}-intro`);
    await b.tap('Enter', 60);
    await b.waitFor((s) => s.phase === 'combat' && s.activeEncounterId === c.boss, `${c.boss} combat`, 5000);
    check(`${c.chapterId} triggers ${c.boss} intro and enters combat`, { boss: c.boss });
    assert.equal(b.errors.length, 0, `${c.chapterId} errors: ${JSON.stringify(b.errors)}`);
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
