import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createToolsTabs } from '../../electron/renderer/panel-transcribe/tools-tabs.js';

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');

test('template tem as 3 sub-guias e secoes', () => {
  const html = read('electron/templates/transcribe.html');
  for (const tab of ['transcribe', 'translate', 'convert']) {
    assert.match(html, new RegExp(`data-tool-tab="${tab}"`), `data-tool-tab=${tab}`);
    assert.match(html, new RegExp(`id="tool-panel-${tab}"`), `tool-panel-${tab}`);
  }
});

test('template de conversao tem seletor de direcao', () => {
  const html = read('electron/templates/transcribe.html');
  assert.match(html, /id="convertTarget"/);
  assert.match(html, /value="mp4"/);
  assert.match(html, /value="mkv"/);
});

function fakeEl() {
  const classes = new Set();
  return {
    hidden: false,
    dataset: {},
    attributes: {},
    classList: {
      add: (c) => classes.add(c),
      remove: (c) => classes.delete(c),
      toggle: (c, force) => { if (force) classes.add(c); else classes.delete(c); },
      contains: (c) => classes.has(c),
    },
    setAttribute(name, value) { this.attributes[name] = String(value); },
    getAttribute(name) { return this.attributes[name] ?? null; },
    addEventListener() {},
  };
}

function fakeDoc() {
  const tabs = {
    transcribe: fakeEl(),
    translate: fakeEl(),
    convert: fakeEl(),
  };
  const panels = {
    transcribe: fakeEl(),
    translate: fakeEl(),
    convert: fakeEl(),
  };
  return {
    _tabs: tabs,
    _panels: panels,
    querySelectorAll(selector) {
      if (selector === '[data-tool-tab]') return Object.values(tabs);
      return [];
    },
    getElementById(id) {
      const name = id.replace('tool-panel-', '');
      return panels[name] || null;
    },
  };
}

test('switchToolTab mostra so o painel ativo e marca aria-selected', () => {
  const doc = fakeDoc();
  for (const [name, el] of Object.entries(doc._tabs)) el.dataset.toolTab = name;
  const storage = { getItem: () => null, setItem() {} };
  const tabs = createToolsTabs({ doc, storage });

  tabs.switchToolTab('translate');
  assert.equal(doc._panels.translate.hidden, false);
  assert.equal(doc._panels.transcribe.hidden, true);
  assert.equal(doc._panels.convert.hidden, true);
  assert.equal(doc._tabs.translate.getAttribute('aria-selected'), 'true');
  assert.equal(doc._tabs.transcribe.getAttribute('aria-selected'), 'false');
  assert.equal(tabs.getActive(), 'translate');
});

test('funciona com NodeList real (sem .find)', () => {
  // NodeList do DOM não tem .find() — o switch precisa converter para array.
  const doc = fakeDoc();
  for (const [name, el] of Object.entries(doc._tabs)) el.dataset.toolTab = name;
  const realQuery = doc.querySelectorAll.bind(doc);
  doc.querySelectorAll = (selector) => {
    const arr = realQuery(selector);
    return { 0: arr[0], 1: arr[1], 2: arr[2], length: arr.length, [Symbol.iterator]: function* () { yield* arr; } };
  };
  const tabs = createToolsTabs({ doc, storage: { getItem: () => null, setItem() {} } });
  tabs.bind();
  tabs.switchToolTab('convert');
  assert.equal(doc._tabs.convert.classList.contains('active'), true);
  assert.equal(doc._tabs.transcribe.classList.contains('active'), false);
  assert.equal(doc._tabs.convert.getAttribute('aria-selected'), 'true');
});

test('sub-guia ativa persiste e e restaurada', () => {
  const doc = fakeDoc();
  for (const [name, el] of Object.entries(doc._tabs)) el.dataset.toolTab = name;
  const store = new Map();
  const storage = {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => store.set(k, v),
  };
  const first = createToolsTabs({ doc, storage });
  first.switchToolTab('convert');
  assert.equal(store.get('sg-tool-tab'), 'convert');

  const doc2 = fakeDoc();
  for (const [name, el] of Object.entries(doc2._tabs)) el.dataset.toolTab = name;
  const second = createToolsTabs({ doc: doc2, storage });
  second.bind();
  assert.equal(second.getActive(), 'convert');
  assert.equal(doc2._panels.convert.hidden, false);
});
