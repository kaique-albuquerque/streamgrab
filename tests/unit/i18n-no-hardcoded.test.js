import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Guarda de regressão: nenhum literal PT-BR visível pode voltar aos
 * renderers JS. Comentários são ignorados; os dicionários em
 * electron/renderer/i18n/locales/ são a única fonte de texto traduzível.
 */

const ACCENTED = /[áéíóúâêôãõçÁÉÍÓÚÂÊÔÃÕÇ]/;

function jsFiles(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...jsFiles(full));
    else if (name.endsWith('.js')) out.push(full);
  }
  return out;
}

function visibleLines(file) {
  return readFileSync(file, 'utf8')
    .split('\n')
    .map((line, i) => ({ line, n: i + 1 }))
    .filter(({ line }) => {
      const trimmed = line.trim();
      return trimmed && !trimmed.startsWith('//') && !trimmed.startsWith('*') && !trimmed.startsWith('/*');
    })
    // Ignora comentários de fim de linha (// ...) e de bloco inline (/* ... */).
    .map(({ line, n }) => ({ line: line.split('//')[0].split('/*')[0], n }))
    .filter(({ line }) => ACCENTED.test(line));
}

test('renderer JS sem literais PT-BR fora dos dicionarios', () => {
  const roots = [
    new URL('../../electron/renderer/', import.meta.url).pathname,
    new URL('../../electron/renderer.js', import.meta.url).pathname,
  ];
  const files = [...jsFiles(roots[0]), roots[1]]
    .filter((f) => !f.includes('/i18n/locales/'));

  const offenders = [];
  for (const file of files) {
    for (const { line, n } of visibleLines(file)) {
      offenders.push(`${file.split('/electron/')[1]}:${n}: ${line.trim().slice(0, 100)}`);
    }
  }
  assert.deepEqual(offenders, []);
});
