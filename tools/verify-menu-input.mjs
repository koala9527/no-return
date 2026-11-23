import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { openBrowser, delay } from './lib/browser-cdp.mjs';

const url = process.env.ACCEPTANCE_URL ?? 'http://127.0.0.1:4179/';
const output = resolve(process.env.ACCEPTANCE_OUTPUT ?? 'tests/evidence/menu-input');
mkdirSync(output, { recursive: true });
const report = { url, status: 'RUNNING', trace: [], diagnostics: [] };
const browser = await openBrowser(url);
const note = async label => {
  const state = await browser.snapshot();
  report.trace.push({ label, panel: state.panel, frame: state.frame, menus: state.menus, cards: state.cards, events: state.events });
  return state;
};
const clickDesign = async (x, y) => {
  const r = await browser.read('(()=>{const r=document.querySelector("canvas").getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height}})()');
  await browser.click(r.x + x * r.width / 1280, r.y + y * r.height / 720);
};
try {
  await browser.waitFor(state => state?.scene === 'TitleScene', 'title', 30000);
  await clickDesign(640, 472);
  await browser.waitFor(state => state?.scene === 'ChapterSelectScene', 'chapter select');
  await clickDesign(198, 350);
  await browser.waitFor(state => state?.scene === 'PreloadScene', 'preload');
  await delay(500); await browser.tap('Enter');
  await browser.waitFor(state => state?.panel === 'intro', 'chapter intro');
  await browser.tap('Enter');
  await browser.waitFor(state => state?.panel === 'draft', 'initial draft');
  await delay(400);
  const before = await note('draft before physical confirmation');
  await browser.send('Emulation.setCPUThrottlingRate', { rate: 6 });
  // CDP messages are sent in this order in one Node turn, before awaiting their replies.
  // These are real keyboard events; X has no menu action and no game state is injected.
  await Promise.all([
    browser.key('Enter', true), browser.key('KeyX', true),
    browser.key('Enter', false), browser.key('KeyX', false),
  ]);
  await browser.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  await delay(150);
  const after = await note('one Enter with an unrelated physical key');
  assert.equal(after.cards.owned.length, before.cards.owned.length + 1);
  assert.equal(after.panel, 'loadout', 'A single physical Enter must leave the newly opened loadout visible');
  assert.equal(after.menus.view, 'loadout');
  await browser.capture(join(output, 'loadout.png'));
  await browser.tap('Enter');
  await browser.waitFor(state => state?.panel === null, 'a second physical Enter resumes play');
  assert.deepEqual(browser.errors, []);
  report.status = 'PASS';
  console.log('MENU INPUT PASS: one physical Enter selects once; a separate Enter resumes');
} catch (error) {
  report.status = 'FAIL'; report.error = error.stack ?? String(error);
  console.error(report.error); process.exitCode = 1;
} finally {
  report.diagnostics = browser.errors;
  report.requests = browser.requests;
  writeFileSync(join(output, 'menu-input.json'), JSON.stringify(report, null, 2) + '\n');
  await browser.close();
}
