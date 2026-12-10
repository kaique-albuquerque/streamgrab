import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateSettingsPayload } from '../../electron/security-payloads-queue/settings.js';

test('turboChunks ate 32 e aceito (teto real do engine)', () => {
  assert.equal(validateSettingsPayload({ turboChunks: 16 })?.turboChunks, 16);
  assert.equal(validateSettingsPayload({ turboChunks: 32 })?.turboChunks, 32);
});

test('turboChunks fora de 1-32 e ignorado (nao entra no payload)', () => {
  assert.deepEqual(validateSettingsPayload({ turboChunks: 0 }), {});
  assert.deepEqual(validateSettingsPayload({ turboChunks: 33 }), {});
  assert.deepEqual(validateSettingsPayload({ turboChunks: 100 }), {});
});

test('turboChunks invalido nao derruba outras chaves validas do payload', () => {
  // Valor fora da faixa é ignorado (não rejeita o save inteiro).
  const clean = validateSettingsPayload({ turboChunks: 999, theme: 'dark' });
  assert.ok(clean, 'payload nao pode ser rejeitado por inteiro');
  assert.equal(clean.theme, 'dark');
  assert.equal('turboChunks' in clean, false);
});
