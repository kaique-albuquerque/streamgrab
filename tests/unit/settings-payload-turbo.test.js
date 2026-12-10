import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateSettingsPayload } from '../../electron/security-payloads-queue/settings.js';

test('turboChunks ate 100 e aceito (alinhado com slider e schema)', () => {
  assert.equal(validateSettingsPayload({ turboChunks: 64 })?.turboChunks, 64);
  assert.equal(validateSettingsPayload({ turboChunks: 65 })?.turboChunks, 65);
  assert.equal(validateSettingsPayload({ turboChunks: 100 })?.turboChunks, 100);
});

test('turboChunks fora de 1-100 e ignorado (nao entra no payload)', () => {
  assert.deepEqual(validateSettingsPayload({ turboChunks: 0 }), {});
  assert.deepEqual(validateSettingsPayload({ turboChunks: 101 }), {});
  assert.deepEqual(validateSettingsPayload({ turboChunks: 128 }), {});
});

test('turboChunks invalido nao derruba outras chaves validas do payload', () => {
  // Valor fora da faixa é ignorado (não rejeita o save inteiro).
  const clean = validateSettingsPayload({ turboChunks: 999, theme: 'dark' });
  assert.ok(clean, 'payload nao pode ser rejeitado por inteiro');
  assert.equal(clean.theme, 'dark');
  assert.equal('turboChunks' in clean, false);
});
