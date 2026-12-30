// Optional, loopback-only companion. No credentials in the page or in this repository.
import { createServer } from 'node:http';
import { readFile, mkdtemp, unlink, rmdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { pathToFileURL } from 'node:url';
const port = 47139;
const host = '127.0.0.1:' + port;
const origin = 'http://' + host;
const paths = new Set([
  'index.html',
  'app.mjs',
  'core.mjs',
  'engine.mjs',
  'inference.mjs',
  'icons.mjs',
  'visual.mjs',
  'mark.svg',
  'pitch.svg',
  'site.css',
  'vendor/web-llm-0.2.89.js',
]);
const mime = {
  mjs: 'text/javascript',
  js: 'text/javascript',
  html: 'text/html',
  svg: 'image/svg+xml',
  css: 'text/css',
};

async function generate(text, signal) {
  const dir = await mkdtemp(join(tmpdir(), 'team-ljh-'));
  const out = join(dir, 'reply.txt');
  try {
    await new Promise((resolve, reject) => {
      const args = [
        'exec',
        '--ignore-user-config',
        '--ephemeral',
        '--skip-git-repo-check',
        '--sandbox',
        'read-only',
        '--disable',
        'shell_tool',
        '--disable',
        'apps',
        '--disable',
        'multi_agent',
        '-c',
        'web_search="disabled"',
        '-c',
        'model_reasoning_effort="low"',
        '-o',
        out,
        '-',
      ];
      const child = spawn(process.platform === 'win32' ? 'codex.exe' : 'codex', args, {
        shell: false,
        cwd: dir,
        windowsHide: true,
        signal,
        timeout: 180000,
        stdio: ['pipe', 'ignore', 'ignore'],
      });
      child.once('error', reject);
      child.once('close', (code) => (code === 0 ? resolve() : reject(Error('Codex failed'))));
      child.stdin.on('error', () => {});
      child.stdin.end(text, 'utf8');
    });
    const body = (await readFile(out, 'utf8')).trim();
    if (!body) throw Error('Missing reply');
    return body;
  } finally {
    await unlink(out).catch(() => {});
    await rmdir(dir).catch(() => {});
  }
}
export function makeServer(respond = generate) {
  let busy = false;
  return createServer(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    const send = (status, body) => {
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(body));
    };
    const expected = '127.0.0.1:' + req.socket.localPort;
    if (req.headers.host !== expected) return send(403, { error: '접근할 수 없습니다.' });
    if (req.method === 'GET') {
      const name = req.url === '/' ? 'index.html' : req.url.substring(1);
      if (!paths.has(name)) return send(404, { error: '찾을 수 없습니다.' });
      try {
        const file = await readFile(new URL('./' + name, import.meta.url));
        res.writeHead(200, { 'Content-Type': mime[name.split('.').at(-1)] + '; charset=utf-8' });
        res.end(file);
      } catch {
        send(404, { error: '파일이 없습니다.' });
      }
      return;
    }
    if (
      req.method !== 'POST' ||
      req.url !== '/respond' ||
      req.headers.origin !== 'http://' + expected ||
      req.headers['x-team-ljh'] !== 'coach' ||
      req.headers['content-type'] !== 'application/json'
    )
      return send(403, { error: '이 PC의 회의실에서 요청하세요.' });
    if (busy) return send(429, { error: '이전 요청을 마친 뒤 다시 시도하세요.' });
    const abort = new AbortController();
    res.on('close', () => {
      if (!res.writableEnded) abort.abort();
    });
    busy = true;
    try {
      let raw = '';
      req.setEncoding('utf8');
      for await (const chunk of req) {
        raw += chunk;
        if (raw.length > 12000) return send(413, { error: '너무 긴 요청입니다.' });
      }
      const { text } = JSON.parse(raw);
      if (typeof text !== 'string' || !text.includes('토론 목적은 감독이'))
        return send(400, { error: '잘못된 형식입니다.' });
      const result = await respond(text, abort.signal);
      send(200, { text: result });
    } catch {
      if (!res.destroyed)
        send(502, {
          error: 'Codex가 응답하지 않았습니다. 이 PC의 Codex CLI 로그인과 사용량, 연결을 확인하세요.',
        });
    } finally {
      busy = false;
    }
  });
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const srv = makeServer();
  srv.on('error', (err) => {
    console.error(
      err.code === 'EADDRINUSE' ? '포트가 이미 사용 중입니다. 기존 실행기를 확인하세요.' : err.message,
    );
    process.exitCode = 1;
  });
  srv.listen(port, '127.0.0.1', () => {
    console.log('TEAM LJH  ' + origin + '  ·  종료 Ctrl+C');
    if (process.platform === 'win32' && process.argv.includes('--open')) {
      spawn('explorer.exe', [origin], { stdio: 'ignore', windowsHide: true }).on('error', () =>
        console.log(origin),
      );
    }
  });
}
