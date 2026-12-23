import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openBrowser, delay } from './lib/browser-cdp.mjs';
import { closeAcceptanceBrowsers } from './lib/headless-runtime.mjs';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const output = process.env.ACCEPTANCE_OUTPUT
  ? resolve(process.env.ACCEPTANCE_OUTPUT)
  : join(ROOT, 'tasks/campaign-refactor/evidence/2026-12-23/production-menu');
mkdirSync(output, { recursive: true });

const origin = process.env.ACCEPTANCE_URL ?? 'http://127.0.0.1:4179/';
const report = {
  classification: 'A3 production menu + M04 water-ink tile renderer smoke',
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

try {
  // 1. Default TitleScene -> 10-chapter ChapterSelectScene -> CampaignStoryScene (real ink map)
  const b = await openBrowser(origin);
  browsers.push(b);
  report.launches.push(b.launchInfo);

  const titleSnap = await b.waitFor((s) => s?.scene === 'TitleScene' && Array.isArray(s.menuLabels), 'TitleScene ready', 10000);
  assert.ok(titleSnap.menuLabels.some((l) => l.includes('十章新篇')), 'primary menu must target 10-chapter campaign');
  assert.ok(titleSnap.menuLabels.some((l) => l.includes('旧版 24 场试玩')), 'secondary legacy entry must remain');
  await delay(800);
  await capture(b, '01-title-scene');
  check('TitleScene promotes 10-chapter campaign and retains legacy entry', { menuLabels: titleSnap.menuLabels });

  // Open 10-chapter ChapterSelectScene (click "十章卷宗选择" at y=360+48+52=460)
  await b.click(640, 460);
  const selectSnap = await b.waitFor((s) => s?.scene === 'ChapterSelectScene' && s.mode === 'campaign', '10-chapter select ready', 10000);
  assert.equal(selectSnap.chapterCount, 10);
  assert.equal(selectSnap.selectedChapterId, 'blood-night');
  await delay(500);
  await capture(b, '02-ten-chapter-select');
  check('ChapterSelectScene displays all 10 campaign chapters', { chapterCount: selectSnap.chapterCount });

  // Toggle to legacy 6-chapter selector and verify intact
  await b.click(1075, 58);
  const legacySnap = await b.waitFor((s) => s?.scene === 'ChapterSelectScene' && s.mode === 'legacy', 'legacy select ready', 10000);
  assert.equal(legacySnap.chapterCount, 6);
  await delay(500);
  await capture(b, '03-legacy-select');
  check('Legacy 6-chapter 24-encounter selector remains accessible', { chapterCount: legacySnap.chapterCount });

  // Toggle back to campaign and press Enter to launch Ch 1 with real HD water-ink tiles
  await b.click(1075, 58);
  await b.waitFor((s) => s?.scene === 'ChapterSelectScene' && s.mode === 'campaign', 'back to campaign select', 10000);
  await delay(300);
  await b.tap('Enter', 80);
  const storySnap = await b.waitFor(
    (s) => s?.scene === 'CampaignStoryScene' && s.ready && s.mapRenderer?.status === 'loaded',
    'CampaignStoryScene with HD ink map loaded',
    25000,
  );
  assert.equal(storySnap.mapRenderer.tileCount, 16);
  assert.ok(storySnap.mapRenderer.foregroundFragments > 0, 'foreground occlusion fragments must be extracted');
  await delay(500);
  await capture(b, '04-blood-night-ink-map');
  check('Blood-night launches with 16 real 4x HD ink tiles and occlusion fragments', { mapRenderer: storySnap.mapRenderer });

  assert.equal(b.errors.length, 0, `Browser diagnostics: ${JSON.stringify(b.errors)}`);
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
