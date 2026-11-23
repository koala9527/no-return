import { spawn } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir, platform } from 'node:os';
import { join, dirname } from 'node:path';
import { createServer } from 'node:net';

export const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Isolated Chrome profile; no dependencies or access to the user's browser session. */
export async function openBrowser(url, { width = 1280, height = 720, mobile = false, args = [] } = {}) {
  const server = createServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  await new Promise((resolve) => server.close(resolve));
  const profile = mkdtempSync(join(tmpdir(), 'no-return-slice-'));
  const environment = typeof process === 'undefined' ? {} : process.env;
  const executable = environment.CHROME_PATH ?? (platform() === 'win32'
    ? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe' : 'google-chrome');
  const chrome = spawn(executable, [
    '--headless=new', '--disable-background-networking', '--disable-background-timer-throttling',
    '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-component-update',
    '--disable-extensions', '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--mute-audio',
    '--autoplay-policy=no-user-gesture-required', '--enable-unsafe-swiftshader',
    `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, `--window-size=${width},${height}`, ...args, 'about:blank',
  ], { stdio: 'ignore', windowsHide: true });
  let spawnError;
  chrome.on('error', (error) => { spawnError = error; });
  let targets;
  for (let attempt = 0; attempt < 100; attempt++) {
    if (spawnError) throw spawnError;
    try { targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json(); if (targets.length) break; } catch { /* startup */ }
    await delay(100);
  }
  if (!targets?.length) { chrome.kill(); throw new Error('Chrome debugger did not start'); }
  const socket = new WebSocket(targets.find((target) => target.type === 'page').webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { socket.addEventListener('open', resolve, { once: true }); socket.addEventListener('error', reject, { once: true }); });
  const pending = new Map();
  const handlers = new Map();
  let id = 0;
  socket.addEventListener('message', ({ data }) => {
    const message = JSON.parse(data);
    if (message.id) {
      const task = pending.get(message.id);
      if (task) { pending.delete(message.id); clearTimeout(task.timer); message.error ? task.reject(new Error(message.error.message)) : task.resolve(message.result); }
    } else for (const handler of handlers.get(message.method) ?? []) handler(message.params);
  });
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const messageId = ++id;
    const timer = setTimeout(() => { pending.delete(messageId); reject(new Error(`CDP timeout: ${method}`)); }, 20000);
    pending.set(messageId, { resolve, reject, timer });
    socket.send(JSON.stringify({ id: messageId, method, params }));
  });
  const on = (name, handler) => { const list = handlers.get(name) ?? []; list.push(handler); handlers.set(name, list); };
  const errors = [];
  const requests = [];
  on('Runtime.exceptionThrown', ({ exceptionDetails }) => errors.push({ kind: 'exception', text: exceptionDetails.exception?.description ?? exceptionDetails.text }));
  on('Log.entryAdded', ({ entry }) => { if (['error', 'warning'].includes(entry.level)) errors.push({ kind: entry.level, text: entry.text }); });
  on('Network.requestWillBeSent', ({ request }) => requests.push(request.url));
  on('Network.loadingFailed', (event) => { if (!event.canceled) errors.push({ kind: 'network', text: event.errorText }); });
  on('Network.responseReceived', ({ response }) => { if (response.status >= 400) errors.push({ kind: 'http', text: `${response.status} ${response.url}` }); });
  await Promise.all(['Page.enable', 'Runtime.enable', 'Log.enable', 'Network.enable'].map((method) => send(method)));
  const metrics = (w, h, isMobile = false) => send('Emulation.setDeviceMetricsOverride', {
    width: w, height: h, deviceScaleFactor: 1, mobile: isMobile, screenWidth: w, screenHeight: h,
    screenOrientation: { type: w > h ? 'landscapePrimary' : 'portraitPrimary', angle: w > h ? 90 : 0 },
  });
  await metrics(width, height, mobile);
  await send('Page.navigate', { url });
  const read = async (expression) => {
    const result = await send('Runtime.evaluate', { expression, returnByValue: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.text);
    return result.result.value;
  };
  const snapshot = () => read('window.__NO_RETURN__?.snapshot()');
  const waitFor = async (predicate, description, timeout = 15000) => {
    const end = Date.now() + timeout;
    let last;
    while (Date.now() < end) { last = await snapshot(); if (predicate(last)) return last; await delay(40); }
    throw new Error(`Timed out: ${description}; last=${JSON.stringify(last)}`);
  };
  const key = async (code, down) => {
    const special = { Enter: ['Enter', 13], Escape: ['Escape', 27], Space: [' ', 32], ArrowUp: ['ArrowUp', 38], ArrowDown: ['ArrowDown', 40], ArrowLeft: ['ArrowLeft', 37], ArrowRight: ['ArrowRight', 39] };
    const digit = /^Digit([0-9])$/.exec(code);
    const [value, virtual] = special[code] ?? (digit ? [digit[1], digit[1].charCodeAt(0)] : [code.slice(3).toLowerCase(), code.charCodeAt(3)]);
    return send('Input.dispatchKeyEvent', { type: down ? 'keyDown' : 'keyUp', code, key: value, windowsVirtualKeyCode: virtual, nativeVirtualKeyCode: virtual });
  };
  const tap = async (code, hold = 40) => { await key(code, true); await delay(hold); await key(code, false); };
  const click = async (x, y) => {
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
  };
  const capture = async (path) => {
    const { data } = await send('Page.captureScreenshot', { format: 'png', fromSurface: true });
    mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, Buffer.from(data, 'base64'));
    return path;
  };
  const close = async () => { try { await send('Browser.close'); } catch { /* Chrome already closed */ } finally { socket.close(); chrome.kill(); } };
  return { send, on, read, snapshot, waitFor, key, tap, click, capture, metrics, errors, requests, close, profile };
}
