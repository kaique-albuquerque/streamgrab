import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../../electron/templates/transcribe.html', import.meta.url), 'utf8');

test('modelos ficam em details recolhivel com resumo', () => {
  assert.match(html, /<details[^>]*id="transcribeModelsDetails"/);
  assert.match(html, /data-field="modelsSummary"/);
  assert.match(html, /id="transcribeModelList"/);
});

test('sem IDs duplicados no template (transcribeModelList unico)', () => {
  const matches = html.match(/id="transcribeModelList"/g) || [];
  assert.equal(matches.length, 1);
  const hintMatches = html.match(/id="transcribeModelsHint"/g) || [];
  assert.equal(hintMatches.length, 1);
});

test('modelos recolhiveis ficam acima do formulario de transcricao', () => {
  const formIdx = html.indexOf('id="transcribeStartBtn"');
  const modelsIdx = html.indexOf('id="transcribeModelsDetails"');
  assert.ok(formIdx > 0 && modelsIdx > 0, 'ambos presentes');
  assert.ok(modelsIdx < formIdx, 'modelos antes do formulario');
});
