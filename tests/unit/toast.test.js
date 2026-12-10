import { test } from 'node:test';
import assert from 'node:assert/strict';
import { showToast } from '../../electron/renderer/toast.js';

/** Elemento fake mínimo (sem jsdom), no padrão dos demais testes de renderer. */
function makeEl(tag = 'div') {
  let ownText = '';
  let ownClass = '';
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
  // className e classList sincronizados, como no DOM real.
  Object.defineProperty(el, 'className', {
    get() { return ownClass; },
    set(v) {
      ownClass = String(v ?? '');
      el.classList._set = new Set(ownClass.split(/\s+/).filter(Boolean));
    },
  });
  return el;
}

function makeDoc() {
  const doc = makeEl('#document');
  doc.createElement = (tag) => makeEl(tag);
  doc.body = makeEl('body');
  return doc;
}

test('showToast de sucesso cria toast visivel com a mensagem', () => {
  const doc = makeDoc();
  const toast = showToast('Configurações salvas.', { kind: 'success', doc });
  assert.ok(toast, 'retorna o elemento do toast');
  assert.equal(doc.body.children.includes(toast), true);
  assert.equal(toast.textContent.includes('Configurações salvas.'), true);
  assert.equal(toast.classList.contains('is-success'), true);
});

test('showToast de erro marca is-error', () => {
  const doc = makeDoc();
  const toast = showToast('Falha ao salvar.', { kind: 'error', doc });
  assert.equal(toast.classList.contains('is-error'), true);
  assert.equal(toast.textContent.includes('Falha ao salvar.'), true);
});

test('toast tem botao de fechar que remove o elemento', async () => {
  const doc = makeDoc();
  const toast = showToast('Aviso', { doc });
  const closeBtn = toast.children.find((c) => c.tagName === 'BUTTON');
  assert.ok(closeBtn, 'botao de fechar existe');
  closeBtn.dispatchEvent({ type: 'click', target: closeBtn, preventDefault() {} });
  // dismiss() anima a saída (220ms) antes de remover do DOM.
  await new Promise((resolve) => setTimeout(resolve, 300));
  assert.equal(doc.body.children.includes(toast), false);
});

test('showToast sem mensagem nao cria nada', () => {
  const doc = makeDoc();
  assert.equal(showToast('', { doc }), null);
  assert.equal(doc.body.children.length, 0);
});
