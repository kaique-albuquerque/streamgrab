import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolveLanguage } from '../../src/core/settings/language.js';
import { createSettingsStore } from '../../src/core/settings/store.js';

/** Store em memória com o mesmo contrato do real (get/set/all). */
function memoryStore(initial = {}) {
  const data = { ...initial };
  return {
    get: (k) => data[k],
    set: (k, v) => { data[k] = v; },
    all: () => ({ ...data }),
    _data: data,
  };
}

test('resolveLanguage com listas reais do SO', () => {
  assert.equal(resolveLanguage({ systemLanguages: ['fr-FR', 'pt-PT'] }), 'pt');
  assert.equal(resolveLanguage({ systemLanguages: ['de-DE', 'en-US'] }), 'en');
  assert.equal(resolveLanguage({ systemLanguages: [] }), 'en');
});

test('primeira execucao: grava idioma do sistema quando ausente', () => {
  const settings = memoryStore({});
  const saved = settings.get('language');
  if (!['pt', 'en', 'es'].includes(saved)) {
    settings.set('language', resolveLanguage({ saved, systemLanguages: ['es-419'] }));
  }
  assert.equal(settings.get('language'), 'es');
});

test('store real persiste language valido e ignora invalido', () => {
  const store = createSettingsStore({ storage: memoryStorage() });
  store.set('language', 'pt');
  assert.equal(store.get('language'), 'pt');
  store.set('language', 'fr');
  assert.equal(store.get('language'), 'pt');
});

test('main expoe app:system-language e grava idioma na primeira execucao', () => {
  const handlers = readFileSync(new URL('../../electron/ipc/app-handlers.js', import.meta.url), 'utf8');
  const bootstrap = readFileSync(new URL('../../electron/main/bootstrap.js', import.meta.url), 'utf8');
  const preload = readFileSync(new URL('../../electron/preload.cjs', import.meta.url), 'utf8');
  assert.match(handlers, /app:system-language/);
  assert.match(handlers, /getPreferredSystemLanguages/);
  assert.match(bootstrap, /resolveLanguage/);
  assert.match(preload, /getSystemLanguage/);
});

function memoryStorage() {
  let data = {};
  return {
    file: ':memory:',
    load() { return data; },
    get() { return data; },
    save(next) { data = { ...next }; },
  };
}
