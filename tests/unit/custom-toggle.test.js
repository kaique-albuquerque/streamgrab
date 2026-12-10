import { test } from 'node:test';
import assert from 'node:assert/strict';
import { enhanceToggle, enhanceAllToggles } from '../../electron/renderer/custom-toggle.js';

/** Elemento fake mínimo (sem jsdom), no padrão dos demais testes de renderer. */
function makeEl(tag = 'div') {
  let ownText = '';
  const el = {
    tagName: tag.toUpperCase(),
    children: [],
    style: {},
    dataset: {},
    className: '',
    type: '',
    checked: false,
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
    focus() { el._focused = true; },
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

function matches(node, selector) {
  if (selector.startsWith('.')) return String(node.className || '').split(/\s+/).includes(selector.slice(1));
  if (selector === 'input[type="checkbox"]') return node.tagName === 'INPUT' && node.type === 'checkbox';
  if (selector.startsWith('[')) {
    const m = /^\[([a-z-]+)(?:="([^"]*)")?\]$/.exec(selector);
    if (!m) return false;
    const [, attr, val] = m;
    if (attr.startsWith('data-')) {
      const key = attr.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase());
      return val === undefined ? key in (node.dataset || {}) : String(node.dataset?.[key]) === val;
    }
    return val === undefined ? node.hasAttribute?.(attr) : node.getAttribute?.(attr) === val;
  }
  return node.tagName === selector.toUpperCase();
}

function makeDoc() {
  const doc = makeEl('#document');
  doc.createElement = (tag) => makeEl(tag);
  doc.body = makeEl('body');
  return doc;
}

function makeCheckbox({ checked = false, disabled = false } = {}) {
  const input = makeEl('input');
  input.type = 'checkbox';
  input.checked = checked;
  input.disabled = disabled;
  return input;
}

function fire(el, type, props = {}) {
  const event = { type, target: el, preventDefault() {}, stopPropagation() {}, ...props };
  el.dispatchEvent(event);
  return event;
}

test('enhanceToggle cria switch e reflete o estado inicial', () => {
  const doc = makeDoc();
  const input = makeCheckbox({ checked: true });
  const label = makeEl('label');
  label.appendChild(input);
  doc.body.appendChild(label);

  const handle = enhanceToggle(input, doc);
  assert.ok(handle, 'handle retornado');
  assert.equal(handle.switch.getAttribute('role'), 'switch');
  assert.equal(handle.switch.getAttribute('aria-checked'), 'true');
  assert.equal(input.dataset.enhancedToggle, '1');
});

test('clique no switch alterna o checkbox e dispara change', () => {
  const doc = makeDoc();
  const input = makeCheckbox({ checked: false });
  const label = makeEl('label');
  label.appendChild(input);
  doc.body.appendChild(label);

  let changes = 0;
  input.addEventListener('change', () => { changes += 1; });

  const handle = enhanceToggle(input, doc);
  fire(handle.switch, 'click');
  assert.equal(input.checked, true);
  assert.equal(changes, 1);
  assert.equal(handle.switch.getAttribute('aria-checked'), 'true');

  fire(handle.switch, 'click');
  assert.equal(input.checked, false);
  assert.equal(changes, 2);
});

test('checkbox desabilitado nao alterna', () => {
  const doc = makeDoc();
  const input = makeCheckbox({ checked: false, disabled: true });
  const label = makeEl('label');
  label.appendChild(input);
  doc.body.appendChild(label);

  const handle = enhanceToggle(input, doc);
  fire(handle.switch, 'click');
  assert.equal(input.checked, false);
});

test('re-enhance e no-op (idempotente)', () => {
  const doc = makeDoc();
  const input = makeCheckbox({});
  const label = makeEl('label');
  label.appendChild(input);
  doc.body.appendChild(label);

  const first = enhanceToggle(input, doc);
  const second = enhanceToggle(input, doc);
  assert.equal(second, first);
});

test('sync() reflete mudancas externas do checkbox', () => {
  const doc = makeDoc();
  const input = makeCheckbox({ checked: false });
  const label = makeEl('label');
  label.appendChild(input);
  doc.body.appendChild(label);

  const handle = enhanceToggle(input, doc);
  input.checked = true;
  handle.sync();
  assert.equal(handle.switch.getAttribute('aria-checked'), 'true');
});

test('enhanceAllToggles encontra checkboxes na raiz', () => {
  const doc = makeDoc();
  const a = makeCheckbox({});
  const b = makeCheckbox({ checked: true });
  const wrap = makeEl('div');
  wrap.append(a, b);
  doc.body.appendChild(wrap);

  const handles = enhanceAllToggles(doc.body, doc);
  assert.equal(handles.length, 2);
});
