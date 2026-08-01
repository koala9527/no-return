import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const chromePath = process.env.CHROME_PATH
  ?? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const targetUrl = process.env.ACCEPTANCE_URL ?? 'http://127.0.0.1:4179/';
const outputDir = resolve('tests/evidence/screenshots');
const debuggingPort = 9237;
const profileDir = mkdtempSync(join(tmpdir(), 'no-return-acceptance-'));

mkdirSync(outputDir, { recursive: true });

const chrome = spawn(chromePath, [
  '--headless=new',
  '--disable-background-networking',
  '--disable-background-timer-throttling',
  '--disable-backgrounding-occluded-windows',
  '--disable-breakpad',
  '--disable-component-update',
  '--disable-default-apps',
  '--disable-extensions',
  '--disable-features=Translate,OptimizationHints',
  '--disable-renderer-backgrounding',
  '--hide-scrollbars',
  '--mute-audio',
  '--no-first-run',
  '--no-default-browser-check',
  '--autoplay-policy=no-user-gesture-required',
  `--remote-debugging-port=${debuggingPort}`,
  `--user-data-dir=${profileDir}`,
  '--window-size=1280,720',
  'about:blank',
], { stdio: 'ignore', windowsHide: true });

const delay = (ms) => new Promise((resolveDelay) => setTimeout(resolveDelay, ms));

async function waitForDebugger() {
  const deadline = Date.now() + 12_000;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`http://127.0.0.1:${debuggingPort}/json/version`);
      if (response.ok) return;
    } catch {
      // Chrome has not opened the debugging socket yet.
    }
    await delay(100);
  }
  throw new Error('Timed out waiting for Chrome DevTools');
}

class CdpClient {
  constructor(url) {
    this.socket = new WebSocket(url);
    this.nextId = 1;
    this.pending = new Map();
    this.listeners = new Map();
  }

  async connect() {
    await new Promise((resolveOpen, rejectOpen) => {
      this.socket.addEventListener('open', resolveOpen, { once: true });
      this.socket.addEventListener('error', rejectOpen, { once: true });
    });
    this.socket.addEventListener('message', (event) => {
      const message = JSON.parse(event.data);
      if (message.id !== undefined) {
        const pending = this.pending.get(message.id);
        if (pending === undefined) return;
        this.pending.delete(message.id);
        if (message.error) pending.reject(new Error(message.error.message));
        else pending.resolve(message.result);
        return;
      }
      for (const listener of this.listeners.get(message.method) ?? []) listener(message.params);
    });
  }

  send(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolveSend, rejectSend) => {
      this.pending.set(id, { resolve: resolveSend, reject: rejectSend });
      this.socket.send(JSON.stringify({ id, method, params }));
    });
  }

  on(method, listener) {
    const listeners = this.listeners.get(method) ?? [];
    listeners.push(listener);
    this.listeners.set(method, listeners);
  }

  close() {
    this.socket.close();
  }
}

async function openPage() {
  const response = await fetch(
    `http://127.0.0.1:${debuggingPort}/json/new?${encodeURIComponent('about:blank')}`,
    { method: 'PUT' },
  );
  if (!response.ok) throw new Error(`Unable to create browser tab: HTTP ${response.status}`);
  const target = await response.json();
  const cdp = new CdpClient(target.webSocketDebuggerUrl);
  await cdp.connect();
  return cdp;
}

async function capture(cdp, filename, settleMs = 120) {
  await delay(settleMs);
  const { data } = await cdp.send('Page.captureScreenshot', {
    format: 'png',
    fromSurface: true,
    captureBeyondViewport: false,
  });
  const path = join(outputDir, filename);
  writeFileSync(path, Buffer.from(data, 'base64'));
  process.stdout.write(`captured ${path}\n`);
}

async function click(cdp, x, y) {
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
}

const keyCodes = {
  KeyA: ['a', 65],
  KeyD: ['d', 68],
  KeyW: ['w', 87],
  KeyJ: ['j', 74],
  KeyK: ['k', 75],
  KeyQ: ['q', 81],
  Escape: ['Escape', 27],
};

async function key(cdp, code, type) {
  const [keyValue, virtualKeyCode] = keyCodes[code];
  await cdp.send('Input.dispatchKeyEvent', {
    type,
    code,
    key: keyValue,
    windowsVirtualKeyCode: virtualKeyCode,
    nativeVirtualKeyCode: virtualKeyCode,
  });
}

async function tapKey(cdp, code, holdMs = 40) {
  await key(cdp, code, 'keyDown');
  await delay(holdMs);
  await key(cdp, code, 'keyUp');
}

async function run() {
  await waitForDebugger();
  const cdp = await openPage();
  const diagnostics = [];

  cdp.on('Runtime.exceptionThrown', ({ exceptionDetails }) => {
    diagnostics.push(`exception: ${exceptionDetails.text}`);
  });
  cdp.on('Log.entryAdded', ({ entry }) => {
    if (entry.level === 'error' || entry.level === 'warning') {
      diagnostics.push(`${entry.level}: ${entry.text}${entry.url ? ` (${entry.url})` : ''}`);
    }
  });
  cdp.on('Network.loadingFailed', ({ errorText, canceled, type }) => {
    if (!canceled) diagnostics.push(`network: ${type} ${errorText}`);
  });

  await Promise.all([
    cdp.send('Page.enable'),
    cdp.send('Runtime.enable'),
    cdp.send('Log.enable'),
    cdp.send('Network.enable'),
  ]);
  await cdp.send('Page.bringToFront');
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: 1280,
    height: 720,
    deviceScaleFactor: 1,
    mobile: false,
    screenWidth: 1280,
    screenHeight: 720,
  });
  await cdp.send('Page.navigate', { url: targetUrl });
  // The first Vite transform plus Phaser/WebGL initialization is noticeably slower
  // than cached scene transitions on CI-class Windows hosts.
  await delay(7_000);

  await capture(cdp, '01-title-desktop.png');

  await click(cdp, 640, 472);
  await delay(2_000);
  await capture(cdp, '02-chapter-select-desktop.png');

  await click(cdp, 198, 350);
  await delay(2_200);
  await capture(cdp, '03-chapter-intro-desktop.png');
  await click(cdp, 32, 32);
  await delay(200);
  await click(cdp, 32, 32);
  await delay(2_500);
  await capture(cdp, '04-battle-touch-desktop.png');

  await click(cdp, 32, 32);
  await delay(240);
  await capture(cdp, '06-pause-desktop.png');
  await click(cdp, 640, 368);
  await delay(180);

  await click(cdp, 1120, 600);
  await delay(45);
  await capture(cdp, '07-light-slash-startup-desktop.png', 5);
  await delay(35);
  await capture(cdp, '07-light-slash-active-desktop.png', 5);

  await delay(90);
  await click(cdp, 1004, 470);
  await delay(105);
  await capture(cdp, '07-heavy-slash-charge-desktop.png', 5);
  await delay(65);
  await capture(cdp, '07-heavy-slash-desktop.png', 5);

  await delay(110);
  await click(cdp, 840, 640);
  await delay(35);
  await capture(cdp, '08-dash-slash-startup-desktop.png', 5);
  await delay(35);
  await capture(cdp, '08-dash-slash-desktop.png', 5);

  await tapKey(cdp, 'KeyA', 20);
  await delay(15);
  await capture(cdp, '05-battle-keyboard-desktop.png', 10);

  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: 896,
    height: 414,
    deviceScaleFactor: 1,
    mobile: true,
    screenWidth: 896,
    screenHeight: 414,
    screenOrientation: { type: 'landscapePrimary', angle: 90 },
  });
  await cdp.send('Page.reload', { ignoreCache: false });
  await delay(1_600);
  await capture(cdp, '09-title-mobile-landscape.png');

  // Canvas is FIT-scaled to 736x414 with 80px horizontal letterboxing.
  await click(cdp, 448, 271);
  await delay(800);
  await click(cdp, 194, 201);
  await delay(1_800);
  await click(cdp, 448, 207);
  await delay(2_200);
  await capture(cdp, '10-battle-touch-mobile-landscape.png');
  await click(cdp, 98, 18);
  await delay(220);
  await capture(cdp, '11-pause-mobile-landscape.png');

  const pageState = await cdp.send('Runtime.evaluate', {
    expression: `JSON.stringify({
      viewport: [innerWidth, innerHeight],
      canvas: [...document.querySelectorAll('canvas')].map((item) => [item.width, item.height, item.getBoundingClientRect().width, item.getBoundingClientRect().height]),
      title: document.title,
    })`,
    returnByValue: true,
  });
  writeFileSync(join(outputDir, 'acceptance-diagnostics.json'), JSON.stringify({
    page: JSON.parse(pageState.result.value),
    diagnostics: [...new Set(diagnostics)],
  }, null, 2));

  cdp.close();
}

try {
  await run();
} finally {
  chrome.kill();
}
