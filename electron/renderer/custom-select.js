/**
 * Dropdown customizado sobre <select> nativo (progressive enhancement).
 *
 * O select continua no DOM (fonte da verdade, visualmente oculto via CSS);
 * este módulo adiciona botão + lista estilizados. Toda seleção escreve no
 * select e dispara `change`, então os painéis não mudam. Opções dinâmicas
 * são acompanhadas via MutationObserver. Lista/posicionamento: custom-select-list.js.
 */

import { optionsOf, selectedOption, renderItems, positionList } from './custom-select-list.js';
import { bindSelectKeys } from './custom-select-keys.js';

const CHEVRON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';

/** Enriquece um <select> com botão + lista customizados (idempotente). */
export function enhanceSelect(select, doc) {
  if (!select || select.dataset?.enhanced === '1') return select?._customSelectHandle || null;
  const documentRef = doc || (typeof document !== 'undefined' ? document : null);
  if (!documentRef || !select.parentNode) return null;

  select.dataset.enhanced = '1';
  select.classList.add('custom-select-native');
  select.setAttribute('aria-hidden', 'true');
  select.tabIndex = -1;

  const wrap = documentRef.createElement('div');
  wrap.className = 'custom-select';
  const button = documentRef.createElement('button');
  button.type = 'button';
  button.className = 'custom-select-button';
  button.setAttribute('aria-haspopup', 'listbox');
  button.setAttribute('aria-expanded', 'false');
  const label = documentRef.createElement('span');
  label.className = 'custom-select-label';
  const chevron = documentRef.createElement('span');
  chevron.className = 'custom-select-chevron';
  chevron.innerHTML = CHEVRON;
  button.append(label, chevron);
  const list = documentRef.createElement('div');
  list.className = 'custom-select-list';
  list.setAttribute('role', 'listbox');
  list.hidden = true;

  let open = false;
  let activeIndex = -1;

  function sync() {
    const opt = selectedOption(select);
    label.textContent = opt ? opt.textContent : '';
    button.disabled = Boolean(select.disabled);
    button.classList.toggle('is-disabled', Boolean(select.disabled));
    renderItems({ doc: documentRef, select, list, onChoose: choose, onHover: setActive });
  }

  function setActive(index) {
    activeIndex = index;
    [...list.children].forEach((item, i) => item.classList.toggle('is-active', i === index));
  }

  function openList() {
    if (select.disabled) return;
    sync();
    open = true;
    list.hidden = false;
    button.setAttribute('aria-expanded', 'true');
    button.classList.add('is-open');
    documentRef.body.appendChild(list);
    positionList({ doc: documentRef, button, list });
    setActive(Math.max(0, optionsOf(select).findIndex((o) => o.value === select.value)));
  }

  function closeList() {
    if (!open) return;
    open = false;
    list.hidden = true;
    button.setAttribute('aria-expanded', 'false');
    button.classList.remove('is-open');
    list.remove();
    button.focus?.();
  }

  function choose(value) {
    select.value = value;
    sync();
    closeList();
    select.dispatchEvent(new Event('change', { bubbles: true }));
  }

  button.addEventListener('click', () => (open ? closeList() : openList()));
  bindSelectKeys({
    button, list,
    isOpen: () => open,
    openList, closeList, choose, setActive,
    getActiveIndex: () => activeIndex,
  });

  const onDocClick = (event) => {
    if (open && !wrap.contains(event.target) && !list.contains(event.target)) closeList();
  };
  const onScrollOrResize = () => { if (open) positionList({ doc: documentRef, button, list }); };
  documentRef.addEventListener?.('click', onDocClick);
  documentRef.addEventListener?.('scroll', onScrollOrResize, true);
  documentRef.addEventListener?.('resize', onScrollOrResize);

  const observer = typeof MutationObserver !== 'undefined'
    ? new MutationObserver(() => sync())
    : null;
  observer?.observe(select, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ['disabled'] });

  select.parentNode.insertBefore(wrap, select.nextSibling);
  wrap.appendChild(select);
  wrap.appendChild(button);

  const handle = {
    button,
    list,
    sync,
    destroy() {
      observer?.disconnect();
      documentRef.removeEventListener?.('click', onDocClick);
      documentRef.removeEventListener?.('scroll', onScrollOrResize, true);
      documentRef.removeEventListener?.('resize', onScrollOrResize);
      list.remove();
      wrap.replaceChildren();
      wrap.parentNode?.insertBefore(select, wrap);
      wrap.remove();
      delete select.dataset.enhanced;
      select.classList.remove('custom-select-native');
      select.removeAttribute('aria-hidden');
      select.removeAttribute('tabindex');
      delete select._customSelectHandle;
    },
  };
  select._customSelectHandle = handle;
  sync();
  return handle;
}

/** Enriquece todos os <select> sob `root` (default: document). */
export function enhanceAllSelects(root, doc) {
  const scope = root || (typeof document !== 'undefined' ? document : null);
  if (!scope || typeof scope.querySelectorAll !== 'function') return [];
  const documentRef = doc || (typeof document !== 'undefined' ? document : null);
  return [...scope.querySelectorAll('select')]
    .map((select) => enhanceSelect(select, documentRef))
    .filter(Boolean);
}
