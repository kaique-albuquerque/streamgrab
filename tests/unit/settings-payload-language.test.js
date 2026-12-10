import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateSettingsPayload } from '../../electron/security-payloads-queue/settings.js';

test('payload aceita language pt/en/es', () => {
  for (const lang of ['pt', 'en', 'es']) {
    const clean = validateSettingsPayload({ language: lang });
    assert.equal(clean?.language, lang);
  }
});

test('payload rejeita language invalido', () => {
  assert.equal(validateSettingsPayload({ language: 'fr' }), null);
  assert.equal(validateSettingsPayload({ language: 42 }), null);
  assert.equal(validateSettingsPayload({ language: '' }), null);
});

test('defaultQuality vazio nao derruba o save inteiro', () => {
  // Arquivos antigos podem ter defaultQuality: "" (campo livre anterior).
  const clean = validateSettingsPayload({ defaultQuality: '', theme: 'dark' });
  assert.ok(clean, 'payload nao pode ser rejeitado por inteiro');
  assert.equal(clean.theme, 'dark');
  assert.equal('defaultQuality' in clean, false);
});

test('defaultQuality valido continua aceito', () => {
  const clean = validateSettingsPayload({ defaultQuality: '720p' });
  assert.equal(clean?.defaultQuality, '720p');
});
