import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { openBrowser, delay } from '../../../../../../tools/lib/browser-cdp.mjs';
import sharp from 'sharp';

const [url, expected, destination] = process.argv.slice(2);
if (!url || !expected || !destination) throw new Error('Usage: verify-entry.mjs URL EXPECTED_SCENE_OR_ProductionTitle OUTPUT_JSON');
const output = resolve(destination);
mkdirSync(dirname(output), { recursive: true });
const browser = await openBrowser(url);
try {
  let state;
  if (expected === 'ProductionTitle') {
    await delay(5000);
    assert.equal(await browser.read('typeof window.__NO_RETURN__'), 'undefined');
    assert(await browser.read('!!document.querySelector("canvas")'));
    state = { inspector: 'undefined', canvas: true };
  } else {
    state = await browser.waitFor(s => s?.scene === expected && (s.ready === undefined || s.ready), expected);
  }
  const screenshot = output.replace(/\.json$/, '.png');
  await browser.capture(screenshot);
  if (expected === 'ProductionTitle') {
    const imageStats = await sharp(screenshot).stats();
    assert(imageStats.entropy > 0.1, `Production capture is blank: entropy=${imageStats.entropy}`);
    state.screenshotEntropy = imageStats.entropy;
  }
  assert.deepEqual(browser.errors, []);
  writeFileSync(output, JSON.stringify({ url, expected, status: 'PASS', state, diagnostics: browser.errors }, null, 2) + '\n');
  console.log(`ENTRY PASS: ${expected}; diagnostics=0`);
} finally { await browser.close(); }
