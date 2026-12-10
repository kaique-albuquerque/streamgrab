import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openGifLightbox } from '../../electron/renderer/gif-lightbox.js';

/** Elemento fake mínimo (sem jsdom), no padrão dos demais testes de renderer. */
function makeEl(tag = 'div') {
  let ownText = '';
  const el = {
    tagName: tag.toUpperCase(),
    children: [],
    style: {},
    dataset: {},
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
    remove() {
      if (el.parentNode) {
        el.parentNode.children = el.parentNode.children.filter((c) => c !== el);
        el.parentNode = null;
      }
    },
    querySelectorAll() { return []; },
    querySelector() { return null; },
  };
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
  return doc;
}

test('openGifLightbox cria overlay com a imagem em tamanho grande', () => {
  const doc = makeDoc();
  const overlay = openGifLightbox({ src: '../assets/download_platform.gif', alt: 'Demo', doc });
  assert.ok(overlay, 'retorna o overlay');
  assert.equal(doc.body.children.includes(overlay), true);
  const img = overlay.children[0]?.children?.find((c) => c.tagName === 'IMG');
  assert.ok(img, 'imagem dentro do modal');
  assert.equal(img.src, '../assets/download_platform.gif');
});

test('clique fora fecha o lightbox', () => {
  const doc = makeDoc();
  const overlay = openGifLightbox({ src: 'x.gif', alt: '', doc });
  overlay.dispatchEvent({ type: 'click', target: overlay, preventDefault() {} });
  assert.equal(doc.body.children.includes(overlay), false);
});

test('botao fechar remove o lightbox', () => {
  const doc = makeDoc();
  const overlay = openGifLightbox({ src: 'x.gif', alt: '', doc });
  const closeBtn = overlay.querySelectorAll?.()[0];
  const btn = overlay.children[0]?.children?.find((c) => c.tagName === 'BUTTON');
  assert.ok(btn || closeBtn, 'botao fechar existe');
  (btn || closeBtn).dispatchEvent({ type: 'click', target: btn || closeBtn, preventDefault() {} });
  assert.equal(doc.body.children.includes(overlay), false);
});

test('sem src nao abre nada', () => {
  const doc = makeDoc();
  assert.equal(openGifLightbox({ src: '', doc }), null);
  assert.equal(doc.body.children.length, 0);
});
