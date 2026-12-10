import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createI18n,
  formatMessage,
  getLocaleTag,
} from '../../electron/renderer/i18n/index.js';
import { pt } from '../../electron/renderer/i18n/locales/pt.js';
import { en } from '../../electron/renderer/i18n/locales/en.js';
import { es } from '../../electron/renderer/i18n/locales/es.js';

test('paridade de chaves entre pt/en/es', () => {
  const ptKeys = Object.keys(pt).sort();
  assert.deepEqual(Object.keys(en).sort(), ptKeys);
  assert.deepEqual(Object.keys(es).sort(), ptKeys);
  assert.ok(ptKeys.length > 100, `esperava >100 chaves, veio ${ptKeys.length}`);
});

test('nenhum valor vazio nos dicionarios', () => {
  for (const [name, dict] of [['pt', pt], ['en', en], ['es', es]]) {
    for (const [key, value] of Object.entries(dict)) {
      assert.equal(typeof value, 'string', `${name}.${key} nao e string`);
      assert.ok(value.trim().length > 0, `${name}.${key} vazio`);
    }
  }
});

test('formatMessage interpola parametros', () => {
  assert.equal(formatMessage('Ola {name}!', { name: 'Ana' }), 'Ola Ana!');
  assert.equal(formatMessage('{a} e {b}', { a: 1, b: 2 }), '1 e 2');
  assert.equal(formatMessage('sem params', {}), 'sem params');
  assert.equal(formatMessage('falta {x}', {}), 'falta {x}');
});

test('t() usa o idioma atual e cai para en', () => {
  const i18n = createI18n({ initial: 'es' });
  assert.equal(i18n.getLanguage(), 'es');
  assert.equal(i18n.t('nav.videos'), es['nav.videos']);
  assert.equal(i18n.t('chave.inexistente'), 'chave.inexistente');
});

test('setLanguage valida e ignora invalidos', () => {
  const i18n = createI18n({ initial: 'en' });
  assert.equal(i18n.setLanguage('fr'), false);
  assert.equal(i18n.getLanguage(), 'en');
  assert.equal(i18n.setLanguage('pt-BR'), true);
  assert.equal(i18n.getLanguage(), 'pt');
});

test('getLocaleTag mapeia idioma para tag BCP-47', () => {
  assert.equal(getLocaleTag('pt'), 'pt-BR');
  assert.equal(getLocaleTag('en'), 'en-US');
  assert.equal(getLocaleTag('es'), 'es-ES');
  assert.equal(getLocaleTag('fr'), 'en-US');
});
