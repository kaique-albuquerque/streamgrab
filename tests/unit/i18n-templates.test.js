import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { pt } from '../../electron/renderer/i18n/locales/pt.js';
import { en } from '../../electron/renderer/i18n/locales/en.js';
import { es } from '../../electron/renderer/i18n/locales/es.js';

const HTML_FILES = [
  new URL('../../electron/index.html', import.meta.url),
  ...readdirSync(new URL('../../electron/templates/', import.meta.url))
    .filter((f) => f.endsWith('.html'))
    .map((f) => new URL(`../../electron/templates/${f}`, import.meta.url)),
  ...readdirSync(new URL('../../electron/templates/tab/', import.meta.url))
    .filter((f) => f.endsWith('.html'))
    .map((f) => new URL(`../../electron/templates/tab/${f}`, import.meta.url)),
];

function extractKeys(html) {
  const keys = new Set();
  for (const m of html.matchAll(/data-i18n(?:-html)?="([^"]+)"/g)) keys.add(m[1].trim());
  for (const m of html.matchAll(/data-i18n-attr="([^"]+)"/g)) {
    for (const pair of m[1].split(';')) {
      const [, key] = pair.split(':').map((s) => s.trim());
      if (key) keys.add(key);
    }
  }
  return keys;
}

test('toda chave data-i18n* dos templates existe em pt/en/es', () => {
  const missing = [];
  for (const file of HTML_FILES) {
    const html = readFileSync(file, 'utf8');
    for (const key of extractKeys(html)) {
      for (const [name, dict] of [['pt', pt], ['en', en], ['es', es]]) {
        if (!(key in dict)) missing.push(`${name}: ${key} (${file.pathname.split('/').pop()})`);
      }
    }
  }
  assert.deepEqual(missing, []);
});

test('settings.html tem seletor de idioma data-setting=language', () => {
  const html = readFileSync(new URL('../../electron/templates/settings.html', import.meta.url), 'utf8');
  assert.match(html, /data-setting="language"/);
});
