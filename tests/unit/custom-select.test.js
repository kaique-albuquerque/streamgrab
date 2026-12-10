import { test } from 'node:test';
import assert from 'node:assert/strict';
import { enhanceSelect, enhanceAllSelects } from '../../electron/renderer/custom-select.js';

/** Elemento fake mínimo: o suficiente para o custom-select (sem jsdom). */
function makeEl(tag = 'div') {
  let ownText = '';
  const el = {
    tagName: tag.toUpperCase(),
    children: [],
    style: {},
    dataset: {},
    className: '',
    value: '',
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
      try { if (!event.target) event.target = el; } catch { /* Event nativo: target somente-leitura */ }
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
    closest(selector) {
      let node = el;
      while (node) {
        if (matches(node, selector)) return node;
        node = node.parentNode;
      }
      return null;
    },
    focus() { el._focused = true; },
    getBoundingClientRect() { return { top: 100, bottom: 130, left: 10, right: 210, width: 200, height: 30 }; },
  };
  Object.defineProperty(el, 'nextSibling', {
    get() {
      if (!el.parentNode) return null;
      const sibs = el.parentNode.children;
      return sibs[sibs.indexOf(el) + 1] || null;
    },
  });
  // textContent agrega o texto dos filhos, como no DOM real.
  Object.defineProperty(el, 'textContent', {
    get() { return ownText + el.children.map((c) => c.textContent).join(''); },
    set(v) { ownText = String(v ?? ''); el.children = []; },
  });
  return el;
}

function matches(node, selector) {
  if (selector.startsWith('.')) {
    return String(node.className || '').split(/\s+/).includes(selector.slice(1))
      || node.classList?.contains?.(selector.slice(1));
  }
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

function makeOption(value, label, selected = false) {
  const opt = makeEl('option');
  opt.value = value;
  opt.textContent = label;
  opt.selected = selected;
  return opt;
}

function makeSelect(options) {
  const select = makeEl('select');
  select.options = options;
  select.children = [...options];
  for (const o of options) o.parentNode = select;
  const sel = options.find((o) => o.selected) || options[0];
  select.value = sel ? sel.value : '';
  Object.defineProperty(select, 'selectedIndex', {
    get() { return options.findIndex((o) => o.value === select.value); },
    set(i) { select.value = options[i]?.value ?? ''; },
  });
  return select;
}

function makeDoc() {
  const doc = makeEl('#document');
  doc.createElement = (tag) => makeEl(tag);
  doc.body = makeEl('body');
  doc.documentElement = makeEl('html');
  doc.documentElement.clientHeight = 800;
  doc.documentElement.clientWidth = 1200;
  return doc;
}

function fire(el, type, props = {}) {
  const event = { type, target: el, preventDefault() {}, stopPropagation() {}, ...props };
  el.dispatchEvent(event);
  return event;
}

test('enhanceSelect cria botao com rotulo da opcao selecionada e lista de itens', () => {
  const doc = makeDoc();
  const select = makeSelect([
    makeOption('best', 'Melhor disponível', true),
    makeOption('720p', '720p'),
    makeOption('lowest', 'Menor disponível'),
  ]);
  const parent = makeEl('div');
  parent.appendChild(select);
  doc.body.appendChild(parent);

  const handle = enhanceSelect(select, doc);
  assert.ok(handle, 'handle retornado');
  assert.equal(handle.button.textContent.includes('Melhor disponível'), true);
  assert.equal(handle.list.children.length, 3);
  assert.equal(select.dataset.enhanced, '1');
});

test('clique no item atualiza o select e dispara change', () => {
  const doc = makeDoc();
  const select = makeSelect([
    makeOption('best', 'Melhor', true),
    makeOption('720p', '720p'),
  ]);
  const parent = makeEl('div');
  parent.appendChild(select);
  doc.body.appendChild(parent);

  let changes = 0;
  select.addEventListener('change', () => { changes += 1; });

  const handle = enhanceSelect(select, doc);
  fire(handle.button, 'click');
  assert.equal(handle.list.hidden, false, 'lista abre no clique');
  fire(handle.list.children[1], 'click');
  assert.equal(select.value, '720p');
  assert.equal(changes, 1);
  assert.equal(handle.list.hidden, true, 'lista fecha apos selecionar');
  assert.equal(handle.button.textContent.includes('720p'), true);
});

test('re-enhance e no-op (idempotente)', () => {
  const doc = makeDoc();
  const select = makeSelect([makeOption('a', 'A', true)]);
  const parent = makeEl('div');
  parent.appendChild(select);
  doc.body.appendChild(parent);

  const first = enhanceSelect(select, doc);
  const second = enhanceSelect(select, doc);
  assert.equal(second, first);
});

test('teclado: setas navegam, Enter seleciona, Esc fecha', () => {
  const doc = makeDoc();
  const select = makeSelect([
    makeOption('a', 'A', true),
    makeOption('b', 'B'),
    makeOption('c', 'C'),
  ]);
  const parent = makeEl('div');
  parent.appendChild(select);
  doc.body.appendChild(parent);

  const handle = enhanceSelect(select, doc);
  fire(handle.button, 'click');
  assert.equal(handle.list.hidden, false);
  fire(handle.button, 'keydown', { key: 'ArrowDown' });
  fire(handle.button, 'keydown', { key: 'Enter' });
  assert.equal(select.value, 'b');
  assert.equal(handle.list.hidden, true);

  fire(handle.button, 'click');
  fire(handle.button, 'keydown', { key: 'Escape' });
  assert.equal(handle.list.hidden, true);
});

test('select desabilitado nao abre', () => {
  const doc = makeDoc();
  const select = makeSelect([makeOption('a', 'A', true), makeOption('b', 'B')]);
  select.disabled = true;
  const parent = makeEl('div');
  parent.appendChild(select);
  doc.body.appendChild(parent);

  const handle = enhanceSelect(select, doc);
  fire(handle.button, 'click');
  assert.equal(handle.list.hidden, true);
});

test('sync() ressincroniza rotulo apos troca de idioma nas options', () => {
  const doc = makeDoc();
  const optEn = makeOption('en', 'English', true);
  const optPt = makeOption('pt', 'Português');
  const select = makeSelect([optEn, optPt]);
  const parent = makeEl('div');
  parent.appendChild(select);
  doc.body.appendChild(parent);

  const handle = enhanceSelect(select, doc);
  assert.equal(handle.button.textContent.includes('English'), true);

  // Troca de idioma: applyI18n reescreve o texto das options.
  optEn.textContent = 'Inglês';
  handle.sync();
  assert.equal(handle.button.textContent.includes('Inglês'), true);
});

test('enhanceAllSelects encontra selects na raiz', () => {
  const doc = makeDoc();
  const s1 = makeSelect([makeOption('a', 'A', true)]);
  const s2 = makeSelect([makeOption('x', 'X', true)]);
  const wrap = makeEl('div');
  wrap.append(s1, s2);
  doc.body.appendChild(wrap);

  const handles = enhanceAllSelects(doc.body, doc);
  assert.equal(handles.length, 2);
});
