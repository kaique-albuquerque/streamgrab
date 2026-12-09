import assert from 'node:assert/strict';
import { test } from 'node:test';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

import { probeFile, startFileDownload } from '../../electron/ipc/file/download-service.js';

function startServer(handler) {
  const server = http.createServer(handler);
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      resolve({ server, url: `http://127.0.0.1:${server.address().port}/arquivo.bin` });
    });
  });
}

function stopServer(server) {
  return new Promise((resolve) => server.close(resolve));
}

function tmpOutput() {
  return path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'sg-file-')), 'out.bin');
}

function rangeHandler(content) {
  return (req, res) => {
    if (req.method === 'HEAD') {
      res.writeHead(200, {
        'Content-Length': content.length,
        'Accept-Ranges': 'bytes',
        'Content-Type': 'application/octet-stream',
      });
      res.end();
      return;
    }
    const range = req.headers.range;
    if (!range) {
      res.writeHead(200, { 'Content-Length': content.length, 'Accept-Ranges': 'bytes' });
      res.end(content);
      return;
    }
    const m = /bytes=(\d+)-(\d*)/.exec(range);
    const start = Number(m[1]);
    const end = m[2] ? Number(m[2]) : content.length - 1;
    res.writeHead(206, {
      'Content-Range': `bytes ${start}-${end}/${content.length}`,
      'Content-Length': end - start + 1,
      'Accept-Ranges': 'bytes',
    });
    res.end(content.subarray(start, end + 1));
  };
}

function plainHandler(content) {
  return (req, res) => {
    res.writeHead(200, { 'Content-Length': content.length, 'Content-Type': 'application/octet-stream' });
    res.end(req.method === 'HEAD' ? undefined : content);
  };
}

test('probeFile retorna FULL_RANGE e plano multipart para servidor com Range', async () => {
  const { server, url } = await startServer(rangeHandler(Buffer.alloc(1024 * 1024, 7)));
  try {
    const out = await probeFile(url, {});
    assert.equal(out.capability, 'FULL_RANGE');
    assert.equal(out.plan.mode, 'multipart');
    assert.equal(out.plan.concurrency, 100);
  } finally { await stopServer(server); }
});

test('startFileDownload sequencial quando servidor nao aceita Range', async () => {
  const { server, url } = await startServer(plainHandler(Buffer.from('hello-file')));
  const output = tmpOutput();
  try {
    const res = await startFileDownload({ url, output, headers: {}, mode: 'auto', signal: new AbortController().signal });
    assert.equal(res.mode, 'sequential');
    assert.equal(fs.readFileSync(output, 'utf8'), 'hello-file');
  } finally { await stopServer(server); }
});

test('startFileDownload multipart gera arquivo identico ao original', async () => {
  const content = Buffer.alloc(2 * 1024 * 1024, 9);
  const { server, url } = await startServer(rangeHandler(content));
  const output = tmpOutput();
  try {
    const res = await startFileDownload({ url, output, headers: {}, mode: 'auto', concurrency: 4, signal: new AbortController().signal });
    assert.equal(res.mode, 'multipart');
    assert.deepEqual(fs.readFileSync(output), content);
  } finally { await stopServer(server); }
});

test('fallback sequencial limpa sidecar de resume obsoleto', async () => {
  const content = Buffer.from('fallback-content');
  const { server, url } = await startServer((req, res) => {
    if (req.method === 'HEAD') {
      res.writeHead(200, { 'Content-Length': content.length, 'Accept-Ranges': 'bytes' });
      res.end();
      return;
    }
    if (req.headers.range === 'bytes=0-0') {
      res.writeHead(206, {
        'Content-Range': `bytes 0-0/${content.length}`,
        'Content-Length': 1,
        'Accept-Ranges': 'bytes',
      });
      res.end(content.subarray(0, 1));
      return;
    }
    res.writeHead(200, { 'Content-Length': content.length });
    res.end(content);
  });
  const output = tmpOutput();
  fs.writeFileSync(`${output}.resume.json`, '{"stale":true}');
  try {
    const res = await startFileDownload({ url, output, headers: {}, mode: 'auto', signal: new AbortController().signal });
    assert.equal(res.mode, 'sequential');
    assert.equal(fs.readFileSync(output, 'utf8'), 'fallback-content');
    assert.equal(fs.existsSync(`${output}.resume.json`), false);
  } finally { await stopServer(server); }
});

test('cancel durante probe interrompe sem esperar todas as tentativas', async () => {
  const { server, url } = await startServer((req, res) => {
    setTimeout(() => {
      if (!res.writableEnded) {
        res.writeHead(200, { 'Content-Length': 4 });
        res.end('data');
      }
    }, 800);
  });
  const output = tmpOutput();
  const controller = new AbortController();
  const started = Date.now();
  setTimeout(() => controller.abort(), 150);
  try {
    await assert.rejects(
      startFileDownload({ url, output, headers: {}, mode: 'auto', signal: controller.signal }),
      (err) => err?.code === 'CANCELLED' || err?.name === 'CancelledError' || /cancel/i.test(err?.message || ''),
    );
    assert.ok(Date.now() - started < 700, `cancel demorou ${Date.now() - started}ms`);
  } finally { await stopServer(server); }
});

test('429 em partes cai para sequencial uma unica vez', async () => {
  const content = Buffer.from('rate-limited-content');
  let partHits = 0;
  const { server, url } = await startServer((req, res) => {
    if (req.method === 'HEAD') {
      res.writeHead(200, { 'Content-Length': content.length, 'Accept-Ranges': 'bytes' });
      res.end();
      return;
    }
    if (req.headers.range === 'bytes=0-0') {
      res.writeHead(206, {
        'Content-Range': `bytes 0-0/${content.length}`,
        'Content-Length': 1,
        'Accept-Ranges': 'bytes',
      });
      res.end(content.subarray(0, 1));
      return;
    }
    if (req.headers.range) {
      partHits++;
      res.writeHead(429, { 'Retry-After': '0' });
      res.end('slow down');
      return;
    }
    res.writeHead(200, { 'Content-Length': content.length });
    res.end(content);
  });
  const output = tmpOutput();
  try {
    const res = await startFileDownload({ url, output, headers: {}, mode: 'auto', signal: new AbortController().signal });
    assert.equal(res.mode, 'sequential');
    assert.equal(fs.readFileSync(output, 'utf8'), 'rate-limited-content');
    assert.ok(partHits >= 1);
  } finally { await stopServer(server); }
});
