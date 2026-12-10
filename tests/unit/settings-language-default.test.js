import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createSettingsStore } from '../../src/core/settings/store.js';
import { resolveLanguage, isSupportedLanguage } from '../../src/core/settings/language.js';

function tempSettingsFile(initial) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sg-lang-default-'));
  const file = path.join(dir, 'settings.json');
  if (initial !== undefined) fs.writeFileSync(file, JSON.stringify(initial, null, 2));
  return { dir, file };
}

test('settings antigo sem language: load nao inventa escolha do usuario', () => {
  const { dir, file } = tempSettingsFile({ version: 1, theme: 'dark' });
  try {
    const settings = createSettingsStore({ file });
    // Sem chave salva, get() deve devolver undefined (não o default 'en'):
    // só assim o bootstrap sabe que precisa resolver pelo sistema.
    assert.equal(settings.get('language'), undefined);
    assert.equal(isSupportedLanguage(settings.get('language')), false);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('update qualquer nao grava language default no arquivo', () => {
  const { dir, file } = tempSettingsFile({ version: 1, theme: 'dark' });
  try {
    const settings = createSettingsStore({ file });
    settings.update({ tutorialCompleted: true });
    const saved = JSON.parse(fs.readFileSync(file, 'utf8'));
    assert.equal('language' in saved, false);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('fluxo completo: sistema pt-BR vence quando nao ha escolha salva', () => {
  const { dir, file } = tempSettingsFile({ version: 1, theme: 'dark' });
  try {
    const settings = createSettingsStore({ file });
    settings.update({ tutorialCompleted: true }); // save intermediário qualquer
    const resolved = resolveLanguage({
      saved: settings.get('language'),
      systemLanguages: ['pt-BR'],
    });
    assert.equal(resolved, 'pt');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('escolha explicita do usuario continua persistida', () => {
  const { dir, file } = tempSettingsFile({ version: 1 });
  try {
    const settings = createSettingsStore({ file });
    settings.set('language', 'es');
    const saved = JSON.parse(fs.readFileSync(file, 'utf8'));
    assert.equal(saved.language, 'es');
    assert.equal(settings.get('language'), 'es');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
