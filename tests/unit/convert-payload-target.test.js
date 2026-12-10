import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { validateConvertPayload } from '../../electron/security-payloads-convert.js';

function makeVideo(name = 'a.mp4') {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sg-convert-payload-'));
  const p = path.join(dir, name);
  fs.writeFileSync(p, Buffer.alloc(1024, 1));
  return p;
}

test('aceita targetContainer mp4', () => {
  const inputPath = makeVideo('a.mkv');
  const p = validateConvertPayload({ inputPath, targetContainer: 'mp4' });
  assert.equal(p?.targetContainer, 'mp4');
  assert.equal(p?.inputPath, inputPath);
});

test('sem targetContainer assume mkv (compatibilidade)', () => {
  const inputPath = makeVideo('a.mp4');
  const p = validateConvertPayload({ inputPath });
  assert.equal(p?.targetContainer, 'mkv');
});

test('targetContainer invalido cai para mkv', () => {
  const inputPath = makeVideo('a.mp4');
  const p = validateConvertPayload({ inputPath, targetContainer: 'avi' });
  assert.equal(p?.targetContainer, 'mkv');
});
