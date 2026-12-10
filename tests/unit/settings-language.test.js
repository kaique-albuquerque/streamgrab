import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  resolveLanguage,
  normalizeLanguageCode,
  isSupportedLanguage,
} from '../../src/core/settings/language.js';
import { coerce } from '../../src/core/settings/coerce.js';
import { DEFAULT_SETTINGS } from '../../src/core/settings/defaults.js';

test('normalizeLanguageCode extrai o prefixo', () => {
  assert.equal(normalizeLanguageCode('pt-BR'), 'pt');
  assert.equal(normalizeLanguageCode('es-419'), 'es');
  assert.equal(normalizeLanguageCode('EN_us'), 'en');
  assert.equal(normalizeLanguageCode(''), '');
  assert.equal(normalizeLanguageCode(null), '');
});

test('resolveLanguage: salvo vence o sistema', () => {
  assert.equal(resolveLanguage({ saved: 'es', systemLanguages: ['pt-BR'] }), 'es');
});

test('resolveLanguage: primeiro idioma do sistema suportado', () => {
  assert.equal(
    resolveLanguage({ saved: null, systemLanguages: ['fr-FR', 'es-419', 'en'] }),
    'es',
  );
  assert.equal(resolveLanguage({ saved: '', systemLanguages: ['pt-BR'] }), 'pt');
});

test('resolveLanguage: fallback en', () => {
  assert.equal(resolveLanguage({ saved: 'fr', systemLanguages: ['de-DE'] }), 'en');
  assert.equal(resolveLanguage({}), 'en');
  assert.equal(resolveLanguage(), 'en');
});

test('isSupportedLanguage', () => {
  assert.equal(isSupportedLanguage('pt'), true);
  assert.equal(isSupportedLanguage('fr'), false);
  assert.equal(isSupportedLanguage(42), false);
});

test('coerce language invalido mantem atual', () => {
  assert.equal(coerce('language', 'es', 'pt'), 'es');
  assert.equal(coerce('language', 'fr', 'pt'), 'pt');
  assert.equal(coerce('language', 42, 'pt'), 'pt');
  // Sem default materializado: ausência = usuário ainda não escolheu.
  assert.equal(DEFAULT_SETTINGS.language, undefined);
});
