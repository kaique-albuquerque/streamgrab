import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRenderer } from '../../electron/renderer/transcribe-model/render.js';
import { createModelState } from '../../electron/renderer/transcribe-model/state.js';

/** Elemento fake mínimo com querySelector por classe (sem jsdom). */
function makeEl(tag = 'div') {
  let ownText = '';
  const el = {
    tagName: tag.toUpperCase(),
    children: [],
    style: {},
    dataset: {},
    className: '',
    hidden: false,
    open: false,
    disabled: false,
    value: '',
    parentNode: null,
    listeners: {},
    attributes: {},
    classList: {
      _set: new Set(),
      add(c) { this._set.add(c); },
      remove(c) { this._set.delete(c); },
      toggle(c, force) {
        if (force === undefined) force = !this._set.has(c);
        if (force) this._set.add(c); else this._set.delete(c);
        return force;
      },
      contains(c) { return this._set.has(c); },
    },
    setAttribute(name, value) { this.attributes[name] = String(value); },
    getAttribute(name) { return this.attributes[name] ?? null; },
    addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); },
    appendChild(child) {
      child.parentNode = el;
      el.children.push(child);
      return child;
    },
    append(...nodes) { for (const n of nodes) this.appendChild(n); },
    replaceChildren(...nodes) {
      el.children = [];
      for (const n of nodes) this.appendChild(n);
    },
    querySelectorAll(selector) {
      const out = [];
      const walk = (node) => {
        for (const child of node.children || []) {
          if (matches(child, selector)) out.push(child);
          walk(child);
        }
      };
      walk(el);
      return out;
    },
    querySelector(selector) { return this.querySelectorAll(selector)[0] || null; },
  };
  Object.defineProperty(el, 'textContent', {
    get() { return ownText + el.children.map((c) => c.textContent).join(''); },
    set(v) { ownText = String(v ?? ''); el.children = []; },
  });
  return el;
}

function matches(node, selector) {
  if (selector.startsWith('.')) return String(node.className || '').split(/\s+/).includes(selector.slice(1));
  const fieldMatch = /^\[data-field="([^"]+)"\]$/.exec(selector);
  if (fieldMatch) return node.dataset?.field === fieldMatch[1];
  if (selector.startsWith('#')) return node.id === selector.slice(1);
  return node.tagName === selector.toUpperCase();
}

function makeDoc() {
  const doc = makeEl('#document');
  doc.createElement = (tag) => makeEl(tag);
  doc.body = makeEl('body');
  doc.appendChild(doc.body);
  doc.querySelector = (selector) => doc.body.querySelector(selector);
  const list = makeEl('ul');
  list.id = 'transcribeModelList';
  const select = makeEl('select');
  select.id = 'transcribeModelSelect';
  const summary = makeEl('span');
  summary.dataset.field = 'modelsSummary';
  const details = makeEl('details');
  details.id = 'transcribeModelsDetails';
  doc.body.append(list, select, summary, details);
  doc.getElementById = (id) => {
    if (id === 'transcribeModelList') return list;
    if (id === 'transcribeModelSelect') return select;
    if (id === 'transcribeModelsDetails') return details;
    return null;
  };
  doc._summary = summary;
  doc._details = details;
  doc._list = list;
  return doc;
}

function setup() {
  const doc = makeDoc();
  globalThis.document = doc;
  const state = createModelState();
  state.models = new Map([
    ['tiny', { model: 'tiny', label: 'tiny', installed: false, expectedSize: 100 }],
    ['small', { model: 'small', label: 'small', installed: true, size: 465, expectedSize: 465 }],
    ['base', { model: 'base', label: 'base', installed: true, size: 141, expectedSize: 141 }],
  ]);
  state.selectedModel = 'small';
  state.defaultModel = 'small';
  const helpers = {
    makeBadge: () => makeEl('span'),
    makeButton: () => makeEl('button'),
    stateText: () => '',
    hint: () => {},
  };
  const renderer = createRenderer({ state, helpers });
  return { doc, state, renderer };
}

test('resumo mostra modelo em uso e contagem de baixados', () => {
  const { doc, renderer } = setup();
  renderer.renderList();
  assert.match(doc._summary.textContent, /small/);
  assert.match(doc._summary.textContent, /2\/3/);
});

test('download em andamento abre o details automaticamente', () => {
  const { doc, state, renderer } = setup();
  renderer.renderList();
  state.downloadingModel = 'tiny';
  renderer.renderModelProgress({ model: 'tiny', percent: 40, downloaded: 40, total: 100 });
  assert.equal(doc._details.open, true);
});
