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
