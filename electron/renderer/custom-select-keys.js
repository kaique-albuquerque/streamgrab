/**
 * Navegação por teclado do dropdown customizado.
 * Recebe callbacks do núcleo (custom-select.js) para abrir/fechar/escolher.
 */

/** Liga o teclado do botão: setas navegam, Enter/Espaço selecionam, Esc fecha. */
export function bindSelectKeys({ button, list, isOpen, openList, closeList, choose, setActive, getActiveIndex }) {
  button.addEventListener('keydown', (event) => {
    if (!isOpen()) {
      if (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        openList();
      }
      return;
    }
    const count = list.children.length;
    if (event.key === 'ArrowDown') { event.preventDefault(); setActive(Math.min(count - 1, getActiveIndex() + 1)); }
    else if (event.key === 'ArrowUp') { event.preventDefault(); setActive(Math.max(0, getActiveIndex() - 1)); }
    else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      const item = list.children[getActiveIndex()];
      if (item) choose(item.dataset.value);
    } else if (event.key === 'Escape') { event.preventDefault(); closeList(); }
    else if (event.key === 'Tab') closeList();
  });
}
