import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');

test('tab.html inclui stepper e welcome, sem sidebar', () => {
  const tab = read('electron/templates/tab.html');
  assert.match(tab, /tab\/stepper\.html/);
  assert.match(tab, /tab\/welcome\.html/);
  assert.doesNotMatch(tab, /sidebar\.html/);
});

test('sidebar.html foi removido', () => {
  assert.equal(existsSync(new URL('../../electron/templates/tab/sidebar.html', import.meta.url)), false);
});

test('stepper tem 3 etapas data-stepper', () => {
  const stepper = read('electron/templates/tab/stepper.html');
  assert.match(stepper, /data-stepper="1"/);
  assert.match(stepper, /data-stepper="2"/);
  assert.match(stepper, /data-stepper="3"/);
});

test('welcome tem GIF, texto e botao de ajuda', () => {
  const welcome = read('electron/templates/tab/welcome.html');
  assert.match(welcome, /data-field="welcome"/);
  assert.match(welcome, /download_platform\.gif/);
  assert.match(welcome, /data-action="urlHelp"/);
});

test('form mantem todas as acoes existentes', () => {
  // analyze/preview ficam no form; download/enqueue/cancel viraram o CTA no progress.
  const form = read('electron/templates/tab/form-card.html');
  const progress = read('electron/templates/tab/progress.html');
  const all = form + progress;
  for (const action of ['analyze', 'preview', 'download', 'enqueue', 'cancel', 'pickDir']) {
    assert.match(all, new RegExp(`data-action="${action}"`), `data-action=${action}`);
  }
  for (const field of ['url', 'filename', 'outputDir', 'turbo']) {
    assert.match(form, new RegExp(`data-field="${field}"`), `data-field=${field}`);
  }
});

test('progress tem log em details recolhido', () => {
  const progress = read('electron/templates/tab/progress.html');
  assert.match(progress, /<details[^>]*data-field="logDetails"/);
  assert.match(progress, /data-field="log"/);
});

test('topbar nao tem caixa ASCII', () => {
  const index = read('electron/index.html');
  assert.doesNotMatch(index, /ascii-box/);
  assert.doesNotMatch(index, /curl-impersonate/);
});
