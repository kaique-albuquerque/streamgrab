import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  TRANSLATE_LANGUAGES,
  isTranslateLanguage,
  languageName,
  normalizeTranslateLanguage,
} from '../../src/translate/languages.js';
import { buildSystemPrompt } from '../../src/translate/prompt/schema.js';

test('catalogo tem pt/en/es/fr/it com nomes legiveis', () => {
  assert.deepEqual(Object.keys(TRANSLATE_LANGUAGES).sort(), ['en', 'es', 'fr', 'it', 'pt']);
  assert.equal(languageName('pt'), 'português brasileiro');
  assert.equal(languageName('en'), 'inglês');
  assert.equal(languageName('es'), 'espanhol');
  assert.equal(languageName('fr'), 'francês');
  assert.equal(languageName('it'), 'italiano');
});

test('isTranslateLanguage valida o conjunto fechado', () => {
  assert.equal(isTranslateLanguage('pt'), true);
  assert.equal(isTranslateLanguage('fr'), true);
  assert.equal(isTranslateLanguage('de'), false);
  assert.equal(isTranslateLanguage(''), false);
  assert.equal(isTranslateLanguage(42), false);
});

test('normalizeTranslateLanguage aceita variantes e cai para o fallback', () => {
  assert.equal(normalizeTranslateLanguage('PT-BR'), 'pt');
  assert.equal(normalizeTranslateLanguage('es-419'), 'es');
  assert.equal(normalizeTranslateLanguage('de'), 'pt');
  assert.equal(normalizeTranslateLanguage(null), 'pt');
  assert.equal(normalizeTranslateLanguage('en', 'pt'), 'en');
});

test('prompt usa origem e destino dinamicos', () => {
  const prompt = buildSystemPrompt({ sourceLang: 'es', targetLang: 'en', charsPerSecond: 17 });
  assert.match(prompt, /espanhol/);
  assert.match(prompt, /inglês/);
  assert.doesNotMatch(prompt, /português/);
});

test('prompt sem origem mantem o padrao en->pt', () => {
  const prompt = buildSystemPrompt({ targetLang: 'pt' });
  assert.match(prompt, /inglês/);
  assert.match(prompt, /português/);
});
