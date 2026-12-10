/**
 * Renderização e posicionamento da lista do dropdown customizado.
 * Usado por custom-select.js; sem estado próprio.
 */

const CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';

export function optionsOf(select) {
  return [...(select.options || select.children || [])].filter((o) => o.tagName === 'OPTION');
}

export function selectedOption(select) {
  const opts = optionsOf(select);
  return opts.find((o) => o.value === select.value) || opts[0] || null;
}

/** (Re)monta os itens da lista a partir das options atuais do select. */
export function renderItems({ doc, select, list, onChoose, onHover }) {
  list.replaceChildren();
  const current = select.value;
  for (const opt of optionsOf(select)) {
    const item = doc.createElement('div');
    item.className = 'custom-select-item';
    item.setAttribute('role', 'option');
    item.dataset.value = opt.value;
    item.setAttribute('aria-selected', String(opt.value === current));
    if (opt.value === current) item.classList.add('is-selected');
    const text = doc.createElement('span');
    text.className = 'custom-select-item-text';
    text.textContent = opt.textContent;
    const check = doc.createElement('span');
    check.className = 'custom-select-check';
    check.innerHTML = CHECK;
    item.append(text, check);
    item.addEventListener('click', () => onChoose(opt.value));
    item.addEventListener('mouseenter', () => onHover(optionsOf(select).indexOf(opt)));
    list.appendChild(item);
  }
}

/** Posiciona a lista abaixo do botão (acima se faltar espaço). */
export function positionList({ doc, button, list }) {
  const rect = button.getBoundingClientRect();
  const listHeight = Math.min(list.scrollHeight || 0, 280);
  const spaceBelow = (doc.documentElement?.clientHeight || 0) - rect.bottom;
  list.style.left = `${rect.left}px`;
  list.style.minWidth = `${rect.width}px`;
  if (spaceBelow < listHeight + 16 && rect.top > listHeight + 16) {
    list.style.top = `${rect.top - listHeight - 6}px`;
  } else {
    list.style.top = `${rect.bottom + 6}px`;
  }
}
