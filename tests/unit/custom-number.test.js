import { test } from 'node:test';
import assert from 'node:assert/strict';
import { enhanceNumberInput } from '../../electron/renderer/custom-number.js';

/** Elemento fake mínimo: o suficiente para o custom-number (sem jsdom). */
function makeEl(tag = 'div') {
  let ownText = '';
  const el = {
    tagName: tag.toUpperCase(),
    children: [],
    style: {
      setProperty(name, value) { this[name] = value; },
      getPropertyValue(name) { return this[name] || ''; },
    },
    dataset: {},
    className: '',
    value: '',
    min: '',
    max: '',
    step: '',
    disabled: false,
    hidden: false,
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
    removeAttribute(name) { delete this.attributes[name]; },
    hasAttribute(name) { return name in this.attributes; },
    addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); },
    removeEventListener(type, fn) {
      this.listeners[type] = (this.listeners[type] || []).filter((f) => f !== fn);
    },
    dispatchEvent(event) {
      try { if (!event.target) event.target = el; } catch { /* Event nativo */ }
      for (const fn of [...(this.listeners[event.type] || [])]) fn(event);
      return true;
    },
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
    insertBefore(node, ref) {
      const i = el.children.indexOf(ref);
      node.parentNode = el;
      if (i === -1) el.children.push(node); else el.children.splice(i, 0, node);
      return node;
    },
    remove() {
      if (el.parentNode) {
        el.parentNode.children = el.parentNode.children.filter((c) => c !== el);
        el.parentNode = null;
      }
    },
    querySelectorAll() { return []; },
    querySelector() { return null; },
    closest() { return null; },
    focus() { el._focused = true; },
    select() { el._selected = true; },
  };
  Object.defineProperty(el, 'nextSibling', {
    get() {
      if (!el.parentNode) return null;
      const sibs = el.parentNode.children;
      return sibs[sibs.indexOf(el) + 1] || null;
    },
  });
  Object.defineProperty(el, 'textContent', {
    get() { return ownText + el.children.map((c) => c.textContent).join(''); },
    set(v) { ownText = String(v ?? ''); el.children = []; },
  });
  return el;
}

function makeDoc() {
  const doc = makeEl('#document');
  doc.createElement = (tag) => makeEl(tag);
  doc.body = makeEl('body');
  doc.documentElement = makeEl('html');
  return doc;
}

function makeNumberInput({ value = '3', min = '1', max = '16' } = {}) {
  const input = makeEl('input');
  input.type = 'number';
  input.value = value;
  input.min = min;
  input.max = max;
  input.step = '1';
  return input;
}

function fire(el, type, props = {}) {
  const event = { type, target: el, preventDefault() {}, stopPropagation() {}, ...props };
  el.dispatchEvent(event);
  return event;
}

test('enhanceNumberInput cria slider + chip com o valor atual', () => {
  const doc = makeDoc();
  const input = makeNumberInput({ value: '3', min: '1', max: '16' });
  const parent = makeEl('div');
  parent.appendChild(input);
  doc.body.appendChild(parent);

  const handle = enhanceNumberInput(input, doc);
  assert.ok(handle, 'handle retornado');
  assert.equal(handle.range.value, '3');
  assert.equal(handle.range.min, '1');
  assert.equal(handle.range.max, '16');
  assert.equal(handle.chip.value, '3');
  assert.equal(input.dataset.enhancedNumber, '1');
});

test('mover o slider atualiza o input numerico e dispara input/change', () => {
  const doc = makeDoc();
  const input = makeNumberInput({ value: '3', min: '1', max: '16' });
  const parent = makeEl('div');
  parent.appendChild(input);
  doc.body.appendChild(parent);

  let inputs = 0;
  let changes = 0;
  input.addEventListener('input', () => { inputs += 1; });
  input.addEventListener('change', () => { changes += 1; });

  const handle = enhanceNumberInput(input, doc);
  handle.range.value = '10';
  fire(handle.range, 'input');
  assert.equal(input.value, '10');
  assert.equal(handle.chip.value, '10');
  assert.equal(inputs, 1);

  fire(handle.range, 'change');
  assert.equal(changes, 1);
});

test('digitar no chip atualiza slider e input (com clamp)', () => {
  const doc = makeDoc();
  const input = makeNumberInput({ value: '3', min: '1', max: '16' });
  const parent = makeEl('div');
  parent.appendChild(input);
  doc.body.appendChild(parent);

  const handle = enhanceNumberInput(input, doc);
  handle.chip.value = '99';
  fire(handle.chip, 'change');
  assert.equal(input.value, '16', 'clamp no maximo');
  assert.equal(handle.range.value, '16');
  assert.equal(handle.chip.value, '16');

  handle.chip.value = '0';
  fire(handle.chip, 'change');
  assert.equal(input.value, '1', 'clamp no minimo');
});

test('re-enhance e no-op (idempotente)', () => {
  const doc = makeDoc();
  const input = makeNumberInput({});
  const parent = makeEl('div');
  parent.appendChild(input);
  doc.body.appendChild(parent);

  const first = enhanceNumberInput(input, doc);
  const second = enhanceNumberInput(input, doc);
  assert.equal(second, first);
});

test('sync() reflete mudancas externas do input no slider/chip', () => {
  const doc = makeDoc();
  const input = makeNumberInput({ value: '3', min: '1', max: '16' });
  const parent = makeEl('div');
  parent.appendChild(input);
  doc.body.appendChild(parent);

  const handle = enhanceNumberInput(input, doc);
  input.value = '12';
  handle.sync();
  assert.equal(handle.range.value, '12');
  assert.equal(handle.chip.value, '12');
});
