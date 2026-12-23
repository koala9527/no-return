import { spawn } from 'node:child_process';
import { accessSync, constants, lstatSync, statSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve, win32, posix } from 'node:path';

export const delay = ms => new Promise(resolveDelay => setTimeout(resolveDelay, ms));

function executableFile(path) {
  try {
    accessSync(path, process.platform === 'win32' ? constants.F_OK : constants.X_OK);
    return statSync(path).isFile();
  } catch { return false; }
}

/** Resolve installed Chrome/Edge only. An invalid explicit override must fail. */
export function resolveBrowserExecutable({ env = process.env, platform = process.platform, isExecutable = executableFile } = {}) {
  const paths = platform === 'win32' ? win32 : posix;
  if (env.CHROME_PATH !== undefined) {
    if (!paths.isAbsolute(env.CHROME_PATH) || !isExecutable(env.CHROME_PATH)) {
      throw new Error(`CHROME_PATH must name an existing absolute browser executable (without shell quotes): ${env.CHROME_PATH}`);
    }
    return env.CHROME_PATH;
  }
  const candidates = [];
  if (platform === 'win32') {
    const drive = env.SystemDrive || 'C:';
    const roots = [...new Set([env.ProgramFiles, env['ProgramFiles(x86)'], env.LOCALAPPDATA,
      `${drive}\\Program Files`, `${drive}\\Program Files (x86)`].filter(Boolean))];
    for (const product of ['Google/Chrome', 'Microsoft/Edge']) {
      for (const root of roots) candidates.push(paths.join(root, product, 'Application', product.endsWith('Chrome') ? 'chrome.exe' : 'msedge.exe'));
    }
  } else {
    if (platform === 'darwin') candidates.push('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge');
    for (const name of ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'microsoft-edge', 'microsoft-edge-stable']) {
      for (const root of (env.PATH ?? '').split(':').filter(root => paths.isAbsolute(root))) candidates.push(paths.join(root, name));
    }
  }
  const executable = candidates.find(isExecutable);
  if (!executable) throw new Error('No installed Chrome/Edge found. Set CHROME_PATH to its absolute executable path; no browser is downloaded.');
  return executable;
}

export function buildHeadlessArgs({ profile, width = 1280, height = 720, args = [] }) {
  if (!Number.isInteger(width) || width <= 0 || !Number.isInteger(height) || height <= 0) throw new Error('Invalid browser viewport');
  // Extra switches may tune rendering, but may never replace isolation or open a UI.
  const reserved = /^--(?:headless|user-data-dir|profile-directory|remote-debugging[^=]*|window-size|app|load-extension|restore-last-session|auto-open-devtools-for-tabs|no-startup-window)(?:=|$)/i;
  if (!Array.isArray(args) || args.some(arg => typeof arg !== 'string' || !/^--[a-z][a-z0-9-]*(?:=.*)?$/i.test(arg) || reserved.test(arg))) {
    throw new Error('Browser args must be switches and cannot override headless/profile/debugger isolation');
  }
  return [
    '--headless=new', '--disable-background-networking', '--disable-background-timer-throttling',
    '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-component-update',
    '--disable-extensions', '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--mute-audio',
    '--autoplay-policy=no-user-gesture-required', '--enable-unsafe-swiftshader',
    '--remote-debugging-address=127.0.0.1', '--remote-debugging-port=0',
    `--user-data-dir=${profile}`, `--window-size=${width},${height}`, ...args, 'about:blank',
  ];
}

/** Explicit output is a new leaf directory; default output is unique per run. */
export async function createAcceptanceOutput(name, { env = process.env, tempRoot = tmpdir() } = {}) {
  if (env.ACCEPTANCE_OUTPUT !== undefined) {
    if (!env.ACCEPTANCE_OUTPUT.trim()) throw new Error('ACCEPTANCE_OUTPUT must be a nonempty new directory');
    const output = resolve(env.ACCEPTANCE_OUTPUT);
    await mkdir(dirname(output), { recursive: true });
    await mkdir(output); // EEXIST is intentional, including an empty directory or symlink.
    return output;
  }
  return mkdtemp(join(tempRoot, `no-return-${name}-`));
}

/** Read-only configuration inspection: no spawn, profile, output directory, or HTTP. */
export function describeHeadlessRun({ url, name, env = process.env }) {
  if (env.ACCEPTANCE_OUTPUT !== undefined) {
    if (!env.ACCEPTANCE_OUTPUT.trim()) throw new Error('ACCEPTANCE_OUTPUT must be a nonempty new directory');
    try {
      lstatSync(resolve(env.ACCEPTANCE_OUTPUT));
      throw new Error(`ACCEPTANCE_OUTPUT already exists: ${resolve(env.ACCEPTANCE_OUTPUT)}`);
    } catch (error) { if (error.code !== 'ENOENT') throw error; }
  }
  return {
    classification: 'launch configuration only; no browser or game checks executed',
    executable: resolveBrowserExecutable({ env }),
    url,
    output: env.ACCEPTANCE_OUTPUT === undefined ? join(tmpdir(), `no-return-${name}-<unique>`) : resolve(env.ACCEPTANCE_OUTPUT),
    outputPolicy: 'new directory only; existing evidence is never overwritten',
    args: buildHeadlessArgs({ profile: join(tmpdir(), 'no-return-headless-<unique>') }),
    node: process.version,
  };
}

async function terminateProcessTree(child) {
  if (!Number.isInteger(child.pid) || child.pid <= 0 || child.exitCode !== null || child.signalCode !== null) return;
  if (process.platform === 'win32') {
    const killer = spawn(join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'taskkill.exe'),
      ['/PID', String(child.pid), '/T', '/F'], { windowsHide: true, shell: false, stdio: ['ignore', 'ignore', 'pipe'] });
    let stderr = '';
    killer.stderr.on('data', chunk => { stderr += chunk; });
    await new Promise((resolveKill, reject) => {
      const timer = setTimeout(() => { killer.kill(); reject(new Error(`taskkill timed out for owned PID ${child.pid}`)); }, 5000);
      killer.once('error', error => { clearTimeout(timer); reject(error); });
      killer.once('exit', code => {
        clearTimeout(timer);
        if (code === 0 || child.exitCode !== null || child.signalCode !== null) resolveKill();
        else reject(new Error(`taskkill failed for owned PID ${child.pid}: ${code}; ${stderr}`));
      });
    });
  } else {
    // Only the group created by our detached spawn, never a process-name match.
    try { process.kill(-child.pid, 'SIGKILL'); } catch (error) { if (error.code !== 'ESRCH') throw error; }
  }
}

/** Low-level launch, also injectable for tests that never start a browser. */
export async function launchHeadlessBrowser({ env = process.env, tempRoot = tmpdir(), width = 1280, height = 720,
  args = [], startupTimeoutMs = 10000, shutdownTimeoutMs = 3000 } = {},
{ spawnProcess = spawn, fetchTargets = fetch, terminate = terminateProcessTree } = {}) {
  const executable = resolveBrowserExecutable({ env });
  buildHeadlessArgs({ profile: '<new isolated profile>', width, height, args });
  const profile = await mkdtemp(join(resolve(tempRoot), 'no-return-headless-'));
  const info = { executable, profile, args: buildHeadlessArgs({ profile, width, height, args }),
    pid: null, stdout: '', stderr: '', exitCode: null, signal: null, profileRemoved: false };
  const controller = new AbortController();
  let child, exited = false, closing = false, closePromise;
  const signalHandlers = new Map();
  const close = graceful => closePromise ??= (async () => {
    closing = true;
    try {
      if (graceful && child?.pid && !exited) {
        try { await graceful(); } catch { /* A closing socket may reject Browser.close. */ }
        const deadline = Date.now() + Math.min(1000, shutdownTimeoutMs);
        while (!exited && Date.now() < deadline) await delay(20);
      }
      if (child?.pid && !exited) {
        await terminate(child);
        const deadline = Date.now() + shutdownTimeoutMs;
        while (!exited && Date.now() < deadline) await delay(20);
        if (!exited) throw new Error(`Owned browser PID ${child.pid} did not exit; profile retained: ${profile}`);
      }
      // profile is the exact mkdtemp result owned by this invocation; never caller supplied.
      if (dirname(resolve(profile)) !== resolve(tempRoot)) throw new Error(`Profile escaped its temporary root: ${profile}`);
      await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
      info.profileRemoved = true;
    } finally {
      for (const [signal, handler] of signalHandlers) process.removeListener(signal, handler);
    }
  })();
  try {
    child = spawnProcess(executable, info.args, { env, windowsHide: true, shell: false,
      detached: process.platform !== 'win32', stdio: ['ignore', 'pipe', 'pipe'] });
    info.pid = child.pid ?? null;
    child.stdout?.on('data', chunk => { info.stdout += chunk; });
    child.stderr?.on('data', chunk => { info.stderr += chunk; });
    child.once('error', error => { if (!child.pid) exited = true; controller.abort(error); });
    child.once('exit', (code, signal) => {
      info.exitCode = code; info.signal = signal;
      if (!closing) controller.abort(new Error(`Browser exited before close (code=${code}, signal=${signal})`));
    });
    child.once('close', () => { exited = true; });
    for (const signal of ['SIGINT', 'SIGTERM']) {
      const handler = () => { process.exitCode = signal === 'SIGINT' ? 130 : 143; controller.abort(new Error(`Headless run interrupted by ${signal}`)); };
      signalHandlers.set(signal, handler); process.on(signal, handler);
    }
    const deadline = Date.now() + startupTimeoutMs;
    let lastError;
    while (Date.now() < deadline) {
      controller.signal.throwIfAborted();
      try {
        // Chrome chooses the port and publishes it only inside this fresh profile.
        const [portText] = (await readFile(join(profile, 'DevToolsActivePort'), 'utf8')).split('\n');
        const port = Number(portText);
        if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid DevToolsActivePort');
        const response = await fetchTargets(`http://127.0.0.1:${port}/json/list`, {
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(Math.max(1, Math.min(1000, deadline - Date.now())))]) });
        if (!response.ok) throw new Error(`Debugger HTTP ${response.status}`);
        const targets = await response.json();
        const target = targets.find(item => item.type === 'page' && item.webSocketDebuggerUrl);
        if (target) {
          const endpoint = new URL(target.webSocketDebuggerUrl);
          if (endpoint.protocol !== 'ws:' || endpoint.hostname !== '127.0.0.1' || Number(endpoint.port) !== port) throw new Error('Unexpected debugger endpoint');
          controller.signal.throwIfAborted();
          info.port = port;
          return { target, info, profile, signal: controller.signal, close };
        }
      } catch (error) { lastError = error; }
      await delay(50);
    }
    controller.signal.throwIfAborted();
    throw new Error(`Chrome/Edge debugger did not start within ${startupTimeoutMs}ms; last=${lastError?.message ?? 'no page target'}`);
  } catch (error) {
    try { await close(); } catch (cleanupError) { info.cleanupError = cleanupError.stack ?? String(cleanupError); }
    error.launchInfo = info;
    throw error;
  }
}

/** Cleanup failures are acceptance failures and are written before the report. */
export async function closeAcceptanceBrowsers(browsers, report) {
  for (const browser of browsers) {
    try { await browser.close(); } catch (error) {
      report.status = 'FAIL';
      (report.cleanupErrors ??= []).push(error.stack ?? String(error));
      console.error(error); process.exitCode = 1;
    }
  }
}
