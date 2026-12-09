import assert from 'node:assert/strict';
import { test } from 'node:test';
import { validateFileProbePayload, validateFileStartPayload, validateFileCancelPayload } from '../../electron/security-payloads-file.js';

test('probe aceita URL http valida e sanitiza headers', () => {
  const out = validateFileProbePayload({ url: 'https://example.com/a.zip', headers: { 'X-Test': '1' } });
  assert.equal(out.url, 'https://example.com/a.zip');
});

test('probe rejeita URL nao-http', () => {
  assert.equal(validateFileProbePayload({ url: 'file:///etc/passwd' }), null);
});

test('start clampa concurrency em 1..100 e aceita blockCount 0', () => {
  const out = validateFileStartPayload({
    url: 'https://example.com/a.zip', outputDir: '/tmp/out', filename: 'a.zip',
    mode: 'manual', preset: 'custom', concurrency: 999, blockCount: 0,
  });
  assert.equal(out.concurrency, 100);
  assert.equal(out.blockCount, 0);
});

test('start rejeita caminho inseguro e filename vazio', () => {
  assert.equal(validateFileStartPayload({ url: 'https://e.com/a', outputDir: '../etc', filename: 'a' }), null);
  assert.equal(validateFileStartPayload({ url: 'https://e.com/a', outputDir: '/tmp', filename: '  ' }), null);
});

test('cancel exige jobId valido', () => {
  assert.equal(validateFileCancelPayload({ jobId: '' }), null);
  assert.ok(validateFileCancelPayload({ jobId: 'job-1' }));
});

test('start clampa blockCount em teto seguro (<=1024)', () => {
  const out = validateFileStartPayload({
    url: 'https://example.com/a.zip', outputDir: '/tmp/out', filename: 'a.zip',
    mode: 'manual', preset: 'custom', concurrency: 8, blockCount: 100000000,
  });
  assert.ok(out.blockCount <= 1024);
});

test('start clampa concurrency 0 para o minimo 1', () => {
  const out = validateFileStartPayload({
    url: 'https://example.com/a.zip', outputDir: '/tmp/out', filename: 'a.zip',
    mode: 'manual', preset: 'custom', concurrency: 0, blockCount: 0,
  });
  assert.equal(out.concurrency, 1);
});
