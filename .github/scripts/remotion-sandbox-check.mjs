import {spawn} from 'node:child_process';
import {readFile, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {createInterface} from 'node:readline';
import {setTimeout as delay} from 'node:timers/promises';

const sandboxUrl = 'chrome://sandbox/';
const [output, executable, ...args] = process.argv.slice(2);
const browser = spawn(executable, args, {stdio: ['ignore', 'pipe', 'pipe']});
browser.stdout.pipe(process.stderr);
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
  process.on(signal, () => browser.kill(signal));
}

const browserExit = new Promise((resolve) => {
  browser.once('error', (error) => resolve({error: error.message}));
  browser.once('close', (code, signal) => resolve({code, signal}));
});

const endpoint = new Promise((resolve) => {
  const lines = createInterface({input: browser.stderr});
  lines.on('line', (line) => {
    const match = /^DevTools listening on (ws:\/\/\S+)$/.exec(line);
    if (match) resolve(match[1]);
    else console.error(line);
  });
});

function connect(url, signal) {
  const socket = new WebSocket(url);
  let nextId = 0;
  const pending = new Map();
  socket.addEventListener('message', ({data}) => {
    const message = JSON.parse(data);
    const request = pending.get(message.id);
    if (!request) return;
    pending.delete(message.id);
    if (message.error) request.reject(new Error(message.error.message));
    else request.resolve(message.result);
  });
  const fail = () => {
    for (const request of pending.values()) request.reject(new Error('CDP disconnected'));
    pending.clear();
  };
  socket.addEventListener('close', fail);
  socket.addEventListener('error', fail);
  signal.addEventListener('abort', () => socket.close(), {once: true});
  return {
    ready: new Promise((resolve, reject) => {
      socket.addEventListener('open', resolve, {once: true});
      socket.addEventListener('error', () => reject(new Error('CDP connection failed')), {once: true});
    }),
    send(method, params = {}, sessionId) {
      return new Promise((resolve, reject) => {
        const id = ++nextId;
        pending.set(id, {resolve, reject});
        socket.send(JSON.stringify({id, method, params, sessionId}));
      });
    },
    close: () => socket.close(),
  };
}

const prefix = join(output, `sandbox-${process.pid}`);
const evidence = {status: 'SANDBOX_CHECK_INCONCLUSIVE', browserPid: browser.pid};
const controller = new AbortController();
let timer;
let devtools;

async function inspect() {
  devtools = await endpoint;
  const url = new URL(devtools);
  if (url.protocol !== 'ws:' || url.hostname !== '127.0.0.1' ||
      !url.pathname.startsWith('/devtools/browser/')) {
    throw new Error('Expected a loopback Chrome browser CDP endpoint');
  }
  const cdp = connect(url, controller.signal);
  try {
    await cdp.ready;
    const {targetId} = await cdp.send('Target.createTarget', {url: 'about:blank'});
    const {sessionId} = await cdp.send('Target.attachToTarget', {targetId, flatten: true});
    const navigation = await cdp.send('Page.navigate', {url: sandboxUrl}, sessionId);
    if (navigation.errorText) throw new Error(navigation.errorText);
    while (true) {
      const {result} = await cdp.send('Runtime.evaluate', {
        expression: '({url: location.href, ready: document.readyState, text: document.body?.innerText ?? "", html: document.documentElement?.outerHTML ?? ""})',
        returnByValue: true,
      }, sessionId);
      const page = result.value;
      evidence.pageUrl = page?.url;
      if (page?.url === sandboxUrl && page.ready === 'complete') {
        const seccomp = /Seccomp-BPF sandbox\s+(Yes|No)\b/i.exec(page.text);
        const isolation = [...page.text.matchAll(/(?:PID namespaces|SUID sandbox)\s+(Yes|No)\b/gi)];
        if (seccomp && isolation.length) {
          await writeFile(`${prefix}.html`, page.html);
          evidence.seccomp = seccomp[1];
          evidence.isolation = isolation.map(([row]) => row);
          const {processInfo} = await cdp.send('SystemInfo.getProcessInfo');
          if (!processInfo.some(({type, id}) => type === 'browser' && id === browser.pid)) {
            throw new Error('CDP process list does not match the launched browser PID');
          }
          const renderers = [];
          for (const {type, id} of processInfo) {
            if (type !== 'renderer') continue;
            const status = await readFile(`/proc/${id}/status`, 'utf8').catch((error) => {
              if (error.code === 'ENOENT' || error.code === 'ESRCH') return null;
              throw error;
            });
            if (!status) continue;
            const field = (name) => new RegExp(`^${name}:\\s*(\\d+)`, 'm').exec(status)?.[1];
            renderers.push({pid: id, seccomp: field('Seccomp'), noNewPrivs: field('NoNewPrivs')});
          }
          evidence.renderers = renderers;
          if (/no/i.test(seccomp[1]) ||
              (isolation.length === 2 && isolation.every(([, value]) => /no/i.test(value))) ||
              renderers.some(({seccomp, noNewPrivs}) => ['0', '1'].includes(seccomp) || noNewPrivs === '0')) {
            evidence.status = 'SANDBOX_INACTIVE';
          } else if (/yes/i.test(seccomp[1]) && isolation.some(([, value]) => /yes/i.test(value)) &&
              renderers.length > 0 && renderers.every(({seccomp, noNewPrivs}) => seccomp === '2' && noNewPrivs === '1')) {
            evidence.status = 'SANDBOX_ACTIVE';
          }
          await cdp.send('Target.closeTarget', {targetId});
          return;
        }
      }
      await delay(150, undefined, {signal: controller.signal});
    }
  } finally {
    cdp.close();
  }
}

try {
  await Promise.race([
    inspect(),
    browserExit.then((result) => { throw new Error(`Chrome exited during sandbox verification: ${JSON.stringify(result)}`); }),
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error('Timed out verifying the Chrome sandbox page over CDP')), 15_000);
    }),
  ]);
} catch (error) {
  if (evidence.status !== 'SANDBOX_INACTIVE') evidence.status = 'SANDBOX_CHECK_INCONCLUSIVE';
  evidence.error = error.message;
} finally {
  clearTimeout(timer);
  controller.abort();
}
await writeFile(`${prefix}.json`, JSON.stringify(evidence, null, 2) + '\n');
console.error(`${evidence.status} browser PID ${browser.pid}${evidence.error ? `: ${evidence.error}` : ''}`);

if (evidence.status === 'SANDBOX_ACTIVE' && process.env.SANDBOX_PREFLIGHT !== '1') {
  // Remotion receives the endpoint only after this exact browser is verified.
  console.error(`DevTools listening on ${devtools}`);
} else {
  browser.kill('SIGTERM');
}
const exit = await browserExit;
process.exitCode = evidence.status !== 'SANDBOX_ACTIVE' ? 1
  : process.env.SANDBOX_PREFLIGHT === '1' ? 0 : (exit.code ?? 1);
