import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { EventEmitter } from 'node:events';
import { existsSync, writeFileSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { PassThrough } from 'node:stream';
import test from 'node:test';
import { buildHeadlessArgs, createAcceptanceOutput, describeHeadlessRun, launchHeadlessBrowser,
  resolveBrowserExecutable, closeAcceptanceBrowsers } from '../../tools/lib/headless-runtime.mjs';
import { openBrowser } from '../../tools/lib/browser-cdp.mjs';

async function fixture(t) {
  const parent = resolve(process.env.HEADLESS_TEST_ROOT ?? tmpdir());
  await mkdir(parent, { recursive: true });
  const root = await mkdtemp(join(parent, 'headless-test-'));
  t.after(async () => {
    assert.equal(dirname(resolve(root)), parent);
    await rm(root, { recursive: true, force: true, maxRetries: 3 });
  });
  return root;
}

test('explicit CHROME_PATH takes priority, including paths with spaces', () => {
  const explicit = 'D:\\Installed Apps\\Edge\\msedge.exe';
  const visited = [];
  assert.equal(resolveBrowserExecutable({ platform: 'win32', env: { CHROME_PATH: explicit },
    isExecutable: path => { visited.push(path); return true; } }), explicit);
  assert.deepEqual(visited, [explicit]);
});

test('bad explicit browser paths never silently fall back', () => {
  for (const path of ['', 'chrome.exe', '"C:\\Chrome\\chrome.exe"', 'C:\\missing\\chrome.exe']) {
    assert.throws(() => resolveBrowserExecutable({ platform: 'win32', env: { CHROME_PATH: path },
      isExecutable: () => false }), /CHROME_PATH/);
  }
});

test('Windows fallback locates installed Chrome and x86 Edge using this PC environment', () => {
  const chrome = 'D:\\Apps\\Google\\Chrome\\Application\\chrome.exe';
  const edge = 'D:\\Apps32\\Microsoft\\Edge\\Application\\msedge.exe';
  const env = { ProgramFiles: 'D:\\Apps', 'ProgramFiles(x86)': 'D:\\Apps32' };
  assert.equal(resolveBrowserExecutable({ platform: 'win32', env, isExecutable: path => [chrome, edge].includes(path) }), chrome);
  assert.equal(resolveBrowserExecutable({ platform: 'win32', env, isExecutable: path => path === edge }), edge);
  assert.throws(() => resolveBrowserExecutable({ platform: 'win32', env, isExecutable: () => false }), /Set CHROME_PATH/);
});

test('Linux PATH and macOS application fallbacks are absolute, with no download', () => {
  assert.equal(resolveBrowserExecutable({ platform: 'linux', env: { PATH: 'relative:/opt/bin:/usr/bin' },
    isExecutable: path => path === '/opt/bin/chromium' }), '/opt/bin/chromium');
  assert.equal(resolveBrowserExecutable({ platform: 'darwin', env: {},
    isExecutable: path => path === '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge' }),
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge');
});

test('arguments require headless, isolated profile and loopback debugger while retaining rendering flags', () => {
  const args = buildHeadlessArgs({ profile: 'D:\\Temp space\\new-profile', width: 960, height: 540, args: ['--disable-local-storage'] });
  for (const expected of ['--headless=new', '--remote-debugging-port=0', '--remote-debugging-address=127.0.0.1',
    '--user-data-dir=D:\\Temp space\\new-profile', '--window-size=960,540', '--enable-unsafe-swiftshader',
    '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-local-storage']) assert(args.includes(expected));
  assert.equal(args.at(-1), 'about:blank');
  for (const arg of ['--headless=false', '--user-data-dir=C:\\existing', '--profile-directory=Default',
    '--remote-debugging-port=9222', '--remote-debugging-pipe', '--app=https://example.com', 'https://example.com', '--']) {
    assert.throws(() => buildHeadlessArgs({ profile: '/new', args: [arg] }), /cannot override/);
  }
});

test('explicit output refuses old reports and default outputs are unique', async t => {
  const root = await fixture(t);
  const output = await createAcceptanceOutput('graybox', { env: { ACCEPTANCE_OUTPUT: join(root, 'nested', 'run') } });
  const report = join(output, 'browser-verification.json');
  await writeFile(report, 'original FAIL\n');
  await assert.rejects(createAcceptanceOutput('graybox', { env: { ACCEPTANCE_OUTPUT: output } }), { code: 'EEXIST' });
  assert.equal(await readFile(report, 'utf8'), 'original FAIL\n');
  const a = await createAcceptanceOutput('graybox', { env: {}, tempRoot: root });
  const b = await createAcceptanceOutput('graybox', { env: {}, tempRoot: root });
  assert.notEqual(a, b);
  await assert.rejects(createAcceptanceOutput('graybox', { env: { ACCEPTANCE_OUTPUT: '' } }), /nonempty/);
});

test('preflight inspects configuration without creating a directory or connecting', async t => {
  const root = await fixture(t);
  const output = join(root, 'not-created');
  const env = { CHROME_PATH: process.execPath, ACCEPTANCE_OUTPUT: output };
  const result = describeHeadlessRun({ url: 'http://127.0.0.1:1/?campaignLab=1', name: 'graybox', env });
  assert.equal(result.output, output);
  assert.match(result.classification, /no browser or game checks/);
  assert.deepEqual(await readdir(root), []);
  assert.throws(() => describeHeadlessRun({ name: 'graybox', env: { ...env, ACCEPTANCE_OUTPUT: root } }), /already exists/);
});

function fakeProcess({ publishPort = true, target = { type: 'page', webSocketDebuggerUrl: 'ws://127.0.0.1:43210/devtools/page/fake' }, start } = {}) {
  const state = { spawned: [], killed: [] };
  const deps = {
    spawnProcess(executable, args, options) {
      const child = new EventEmitter();
      Object.assign(child, { pid: 424242, exitCode: null, signalCode: null, stdout: new PassThrough(), stderr: new PassThrough() });
      child.finish = (code = 0, signal = null) => {
        child.exitCode = code; child.signalCode = signal;
        child.emit('exit', code, signal); child.emit('close', code, signal);
      };
      const profile = args.find(arg => arg.startsWith('--user-data-dir=')).slice('--user-data-dir='.length);
      state.spawned.push({ executable, args, options, child, profile });
      if (publishPort) writeFileSync(join(profile, 'DevToolsActivePort'), '43210\n/devtools/browser/fake\n');
      queueMicrotask(() => start?.(child));
      return child;
    },
    async fetchTargets(url) {
      assert.equal(url, 'http://127.0.0.1:43210/json/list');
      return { ok: true, json: async () => [target] };
    },
    async terminate(child) { state.killed.push(child.pid); child.finish(null, 'SIGKILL'); },
  };
  return { state, deps };
}

function launchOptions(root, extra = {}) {
  return { env: { CHROME_PATH: process.execPath }, tempRoot: root, startupTimeoutMs: 200, shutdownTimeoutMs: 100, ...extra };
}

test('successful mocked launch owns a fresh profile and cleanup is awaited and idempotent', async t => {
  const root = await fixture(t);
  const listeners = process.listenerCount('SIGINT');
  const { state, deps } = fakeProcess({ start: child => { child.stdout.write('stdout\n'); child.stderr.write('stderr\n'); } });
  const runtime = await launchHeadlessBrowser(launchOptions(root), deps);
  const spawned = state.spawned[0];
  assert.equal(spawned.options.windowsHide, true);
  assert.equal(spawned.options.shell, false);
  assert.equal(dirname(runtime.profile), root);
  assert.equal(runtime.info.stderr, 'stderr\n');
  await Promise.all([runtime.close(), runtime.close()]);
  assert.deepEqual(state.killed, [424242]);
  assert.equal(runtime.info.profileRemoved, true);
  assert.equal(existsSync(runtime.profile), false);
  assert.equal(process.listenerCount('SIGINT'), listeners);
});

test('graceful exit avoids force termination and waits for profile removal', async t => {
  const root = await fixture(t);
  const { state, deps } = fakeProcess();
  const runtime = await launchHeadlessBrowser(launchOptions(root), deps);
  await runtime.close(async () => state.spawned[0].child.finish());
  assert.deepEqual(state.killed, []);
  assert.equal(runtime.info.exitCode, 0);
  assert.equal(runtime.info.profileRemoved, true);
});

test('asynchronous spawn failure retains original error and removes only the new profile', async t => {
  const root = await fixture(t);
  const marker = join(root, 'untouched.txt'); await writeFile(marker, 'keep');
  const failure = Object.assign(new Error('spawn EACCES'), { code: 'EACCES' });
  const { state, deps } = fakeProcess({ publishPort: false, start: child => { child.pid = undefined; child.emit('error', failure); } });
  await assert.rejects(launchHeadlessBrowser(launchOptions(root), deps), error => {
    assert.equal(error, failure); assert.equal(error.launchInfo.profileRemoved, true); return true;
  });
  assert.deepEqual(state.killed, []);
  assert.deepEqual(await readdir(root), ['untouched.txt']);
});

test('synchronous spawn failure and startup timeout both clean their isolated profiles', async t => {
  const root = await fixture(t);
  const fake = fakeProcess({ publishPort: false });
  await assert.rejects(launchHeadlessBrowser(launchOptions(root), {
    ...fake.deps, spawnProcess() { throw new Error('sync spawn error'); },
  }), /sync spawn error/);
  await assert.rejects(launchHeadlessBrowser(launchOptions(root, { startupTimeoutMs: 70 }), fake.deps), error => {
    assert.match(error.message, /did not start/); assert.equal(error.launchInfo.profileRemoved, true); return true;
  });
  assert.deepEqual(fake.state.killed, [424242]);
  assert.deepEqual(await readdir(root), []);
});

test('early child exit retains stderr and exit code', async t => {
  const root = await fixture(t);
  const fake = fakeProcess({ publishPort: false, start: child => { child.stderr.write('original launch failure\n'); child.finish(23); } });
  await assert.rejects(launchHeadlessBrowser(launchOptions(root), fake.deps), error => {
    assert.match(error.message, /code=23/); assert.equal(error.launchInfo.stderr, 'original launch failure\n');
    assert.equal(error.launchInfo.exitCode, 23); assert.equal(error.launchInfo.profileRemoved, true); return true;
  });
  assert.deepEqual(fake.state.killed, []);
});

test('invalid viewport or isolation overrides fail before allocating a profile', async t => {
  const root = await fixture(t);
  await assert.rejects(launchHeadlessBrowser(launchOptions(root, { args: ['--user-data-dir=existing'] })), /cannot override/);
  await assert.rejects(launchHeadlessBrowser(launchOptions(root, { width: NaN })), /viewport/);
  assert.deepEqual(await readdir(root), []);
});

test('foreign debugger endpoints cannot be attached and startup cleanup still runs', async t => {
  const root = await fixture(t);
  const fake = fakeProcess({ target: { type: 'page', webSocketDebuggerUrl: 'ws://127.0.0.1:9222/devtools/page/foreign' } });
  await assert.rejects(launchHeadlessBrowser(launchOptions(root, { startupTimeoutMs: 70 }), fake.deps), /Unexpected debugger endpoint/);
  assert.deepEqual(fake.state.killed, [424242]);
});

test('cleanup failure is retained alongside the startup failure and profile is kept', async t => {
  const root = await fixture(t);
  const fake = fakeProcess({ publishPort: false });
  await assert.rejects(launchHeadlessBrowser(launchOptions(root, { startupTimeoutMs: 70 }), {
    ...fake.deps, terminate: async () => { throw new Error('owned PID termination refused'); },
  }), error => {
    assert.match(error.message, /did not start/); assert.match(error.launchInfo.cleanupError, /termination refused/);
    assert.equal(error.launchInfo.profileRemoved, false); assert(existsSync(error.launchInfo.profile)); return true;
  });
});

test('startup interruption cleans up and removes its signal listeners', async t => {
  const root = await fixture(t);
  const listeners = process.listenerCount('SIGTERM');
  const originalExit = process.exitCode;
  t.after(() => { process.exitCode = originalExit; });
  const fake = fakeProcess({ publishPort: false, start: () => process.emit('SIGTERM') });
  await assert.rejects(launchHeadlessBrowser(launchOptions(root), fake.deps), error => {
    assert.match(error.message, /interrupted by SIGTERM/); assert.equal(error.launchInfo.profileRemoved, true); return true;
  });
  assert.equal(process.exitCode, 143);
  assert.deepEqual(fake.state.killed, [424242]);
  assert.equal(process.listenerCount('SIGTERM'), listeners);
});

test('timeout waits for actual child exit before deleting its profile', async t => {
  const root = await fixture(t);
  const fake = fakeProcess({ publishPort: false });
  let profileAtExit;
  await assert.rejects(launchHeadlessBrowser(launchOptions(root, { startupTimeoutMs: 70 }), {
    ...fake.deps,
    async terminate(child) {
      setTimeout(() => { profileAtExit = existsSync(fake.state.spawned[0].profile); child.finish(); }, 30);
    },
  }), error => {
    assert.match(error.message, /did not start/); assert.equal(error.launchInfo.profileRemoved, true); return true;
  });
  assert.equal(profileAtExit, true);
  assert.deepEqual(await readdir(root), []);
});

test('CDP connection and initialization failures close the owned runtime', async () => {
  for (const failConnect of [true, false]) {
    let closed = 0;
    const runtime = { info: {}, signal: new AbortController().signal, target: { webSocketDebuggerUrl: 'ws://127.0.0.1/fake' },
      close: async () => { closed++; } };
    class FakeSocket extends EventTarget {
      static OPEN = 1;
      readyState = 1;
      constructor() { super(); queueMicrotask(() => this.dispatchEvent(new Event(failConnect ? 'error' : 'open'))); }
      send(text) {
        const request = JSON.parse(text);
        queueMicrotask(() => this.dispatchEvent(new MessageEvent('message', {
          data: JSON.stringify({ id: request.id, error: { message: 'CDP init failure' } }),
        })));
      }
      close() { this.readyState = 3; this.dispatchEvent(new Event('close')); }
    }
    await assert.rejects(openBrowser('about:blank', {}, { launch: async () => runtime, Socket: FakeSocket }),
      failConnect ? /WebSocket closed or failed/ : /CDP init failure/);
    assert.equal(closed, 1);
  }
});

test('successful mocked CDP keeps input behavior and graceful close; a crashed browser cannot close as PASS', async () => {
  for (const crash of [false, true]) {
    const controller = new AbortController();
    const calls = [];
    let closed = 0;
    const runtime = { info: {}, profile: '/owned-test-profile', signal: controller.signal,
      target: { webSocketDebuggerUrl: 'ws://127.0.0.1/fake' },
      close: async graceful => { closed++; await graceful(); } };
    class FakeSocket extends EventTarget {
      static OPEN = 1;
      readyState = 1;
      constructor() { super(); queueMicrotask(() => this.dispatchEvent(new Event('open'))); }
      send(text) {
        const request = JSON.parse(text); calls.push(request);
        queueMicrotask(() => this.dispatchEvent(new MessageEvent('message', {
          data: JSON.stringify({ id: request.id, result: {} }),
        })));
      }
      close() { this.readyState = 3; this.dispatchEvent(new Event('close')); }
    }
    const browser = await openBrowser('http://127.0.0.1:4179/?campaignLab=1', { mobile: true, width: 960, height: 540 },
      { launch: async () => runtime, Socket: FakeSocket });
    await browser.tap('ArrowLeft', 0);
    const keys = calls.filter(call => call.method === 'Input.dispatchKeyEvent');
    assert.deepEqual(keys.map(call => [call.params.type, call.params.code, call.params.windowsVirtualKeyCode]),
      [['keyDown', 'ArrowLeft', 37], ['keyUp', 'ArrowLeft', 37]]);
    assert.equal(calls.find(call => call.method === 'Emulation.setDeviceMetricsOverride').params.mobile, true);
    if (crash) {
      controller.abort(new Error('browser crashed'));
      await assert.rejects(browser.close(), /browser crashed/);
      assert.equal(calls.filter(call => call.method === 'Browser.close').length, 0);
    } else {
      await Promise.all([browser.close(), browser.close()]);
      assert.equal(calls.filter(call => call.method === 'Browser.close').length, 1);
    }
    assert.equal(closed, 1);
  }
});

test('acceptance cleanup continues across failures and cannot leave a PASS report', async t => {
  const originalExit = process.exitCode;
  t.after(() => { process.exitCode = originalExit; });
  t.mock.method(console, 'error', () => {});
  const seen = [];
  const report = { status: 'PASS' };
  await closeAcceptanceBrowsers([
    { close: async () => { seen.push(1); throw new Error('cleanup failed'); } },
    { close: async () => { seen.push(2); } },
  ], report);
  assert.deepEqual(seen, [1, 2]); assert.equal(report.status, 'FAIL');
  assert.match(report.cleanupErrors[0], /cleanup failed/); assert.equal(process.exitCode, 1);
});

test('real non-browser Node process tree is stopped after startup timeout', async t => {
  const root = await fixture(t);
  let childPid, descendantPid;
  const program = `const {spawn}=require('node:child_process');
    const child=spawn(process.execPath,['-e','setInterval(()=>{},1000)'],{stdio:'ignore',windowsHide:true});
    console.log('DESCENDANT='+child.pid); process.stderr.write('node fixture, no browser launched\\n');
    setInterval(()=>{},1000);`;
  await assert.rejects(launchHeadlessBrowser(launchOptions(root, { startupTimeoutMs: 1000, shutdownTimeoutMs: 3000 }), {
    spawnProcess(_executable, _args, options) {
      const child = spawn(process.execPath, ['-e', program], { ...options, env: process.env });
      childPid = child.pid; return child;
    },
  }), error => {
    assert.match(error.message, /did not start/);
    assert.match(error.launchInfo.stderr, /no browser launched/);
    descendantPid = Number(/DESCENDANT=(\d+)/.exec(error.launchInfo.stdout)?.[1]);
    assert(descendantPid > 0); assert.equal(error.launchInfo.profileRemoved, true); return true;
  });
  for (const pid of [childPid, descendantPid]) assert.throws(() => process.kill(pid, 0), { code: 'ESRCH' });
});
