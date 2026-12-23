import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { launchHeadlessBrowser, delay } from './headless-runtime.mjs';

export { delay };

/** Isolated Chrome profile; no dependencies or access to the user's browser session. */
export async function openBrowser(url, { width = 1280, height = 720, mobile = false, args = [] } = {},
  { launch = launchHeadlessBrowser, Socket = WebSocket } = {}) {
  const runtime = await launch({ width, height, args });
  let socket;
  const pending = new Map();
  const failPending = error => {
    for (const task of pending.values()) { clearTimeout(task.timer); task.reject(error); }
    pending.clear();
  };
  let closePromise;
  const close = () => closePromise ??= (async () => {
    try {
      await runtime.close(() => {
        if (!runtime.signal.aborted && socket?.readyState === Socket.OPEN && send) return send('Browser.close', {}, 1000);
      });
      runtime.signal.throwIfAborted();
    } catch (error) {
      if (runtime.signal.aborted && error !== runtime.signal.reason) {
        runtime.info.cleanupError = error.stack ?? String(error);
        throw runtime.signal.reason;
      }
      throw error;
    } finally {
      runtime.signal.removeEventListener('abort', interrupted);
      failPending(new Error('Browser connection closed'));
      socket?.close();
    }
  })();
  const interrupted = () => {
    failPending(runtime.signal.reason);
    socket?.close();
    void close().catch(() => { /* The caller awaits close and records cleanup errors. */ });
  };
  let send;
  try {
    runtime.signal.throwIfAborted();
    socket = new Socket(runtime.target.webSocketDebuggerUrl);
    runtime.signal.addEventListener('abort', interrupted, { once: true });
    await new Promise((resolveOpen, reject) => {
      const timer = setTimeout(() => finish(new Error('Chrome debugger WebSocket did not open')), 10000);
      const finish = error => {
        clearTimeout(timer);
        socket.removeEventListener('open', opened); socket.removeEventListener('error', failed);
        socket.removeEventListener('close', failed); runtime.signal.removeEventListener('abort', aborted);
        error ? reject(error) : resolveOpen();
      };
      const opened = () => finish();
      const failed = () => finish(new Error('Chrome debugger WebSocket closed or failed'));
      const aborted = () => finish(runtime.signal.reason);
      socket.addEventListener('open', opened, { once: true }); socket.addEventListener('error', failed, { once: true });
      socket.addEventListener('close', failed, { once: true }); runtime.signal.addEventListener('abort', aborted, { once: true });
    });
    socket.addEventListener('close', () => failPending(new Error('Chrome debugger WebSocket closed')));
    socket.addEventListener('error', () => failPending(new Error('Chrome debugger WebSocket failed')));
    const handlers = new Map();
    let id = 0;
    socket.addEventListener('message', ({ data }) => {
      const message = JSON.parse(data);
      if (message.id) {
        const task = pending.get(message.id);
        if (task) { pending.delete(message.id); clearTimeout(task.timer); message.error ? task.reject(new Error(message.error.message)) : task.resolve(message.result); }
      } else for (const handler of handlers.get(message.method) ?? []) handler(message.params);
    });
    send = (method, params = {}, timeoutMs = 20000) => new Promise((resolve, reject) => {
      if (socket.readyState !== Socket.OPEN) { reject(new Error(`CDP socket is closed: ${method}`)); return; }
      const messageId = ++id;
      const timer = setTimeout(() => { pending.delete(messageId); reject(new Error(`CDP timeout: ${method}`)); }, timeoutMs);
      pending.set(messageId, { resolve, reject, timer });
      try { socket.send(JSON.stringify({ id: messageId, method, params })); }
      catch (error) { clearTimeout(timer); pending.delete(messageId); reject(error); }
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
    return { send, on, read, snapshot, waitFor, key, tap, click, capture, metrics, errors, requests, close, profile: runtime.profile, launchInfo: runtime.info };
  } catch (error) {
    try { await close(); } catch (cleanupError) { runtime.info.cleanupError = cleanupError.stack ?? String(cleanupError); }
    error.launchInfo = runtime.info;
    throw error;
  }
}
