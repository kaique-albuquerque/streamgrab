/**
 * Testes do alvo de conversão bidirecional (targetContainer mkv|mp4).
 */
import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { convertToMkv } from '../../src/convert/index.js';

const cleanups = [];

afterEach(() => {
  while (cleanups.length) {
    try { cleanups.pop()(); } catch { /* best-effort */ }
  }
});

function tmpDir() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sg-convert-target-'));
  cleanups.push(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function makeVideo(dir, name) {
  const p = path.join(dir, name);
  fs.writeFileSync(p, Buffer.alloc(2048, 1));
  return p;
}

function okRun({ args }) {
  const out = args[args.length - 1];
  fs.writeFileSync(out, Buffer.alloc(4096, 2));
  return { promise: Promise.resolve({ ok: true, code: 0 }) };
}

test('alvo mp4: entrada .mkv gera .mp4 ao lado', async () => {
  const dir = tmpDir();
  const input = makeVideo(dir, 'a.mkv');
  const r = await convertToMkv({ inputPath: input, targetContainer: 'mp4', deps: { run: okRun } });
  assert.equal(r.outputPath, path.join(dir, 'a.mp4'));
  assert.equal(r.alreadyInTarget, false);
  assert.equal(fs.existsSync(r.outputPath), true);
});

test('entrada ja no alvo mp4: nao chama ffmpeg', async () => {
  const dir = tmpDir();
  const input = makeVideo(dir, 'a.mp4');
  let called = false;
  const r = await convertToMkv({
    inputPath: input,
    targetContainer: 'mp4',
    deps: { run: () => { called = true; return { promise: Promise.resolve({ ok: true }) }; } },
  });
  assert.equal(r.alreadyInTarget, true);
  assert.equal(called, false);
  assert.equal(r.outputPath, input);
});

test('alvo invalido cai para mkv (padrao)', async () => {
  const dir = tmpDir();
  const input = makeVideo(dir, 'a.mp4');
  const r = await convertToMkv({ inputPath: input, targetContainer: 'avi', deps: { run: okRun } });
  assert.equal(r.outputPath, path.join(dir, 'a.mkv'));
});

test('sem alvo: comportamento atual (mkv) preservado', async () => {
  const dir = tmpDir();
  const input = makeVideo(dir, 'a.mp4');
  const r = await convertToMkv({ inputPath: input, deps: { run: okRun } });
  assert.equal(r.outputPath, path.join(dir, 'a.mkv'));
  assert.equal(r.alreadyMkv, false);
});
