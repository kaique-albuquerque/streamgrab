/**
 * Lightbox do GIF de boas-vindas: abre a imagem em tamanho grande
 * (overlay escurecido + modal centralizado, mesmo padrão do preview).
 * Fecha por clique fora, botão ✕ ou Esc.
 */

const CLOSE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>';

/**
 * Abre o lightbox com a imagem informada.
 * @returns {HTMLElement|null} overlay criado (ou null sem src/doc).
 */
export function openGifLightbox({ src, alt = '', doc } = {}) {
  const documentRef = doc || (typeof document !== 'undefined' ? document : null);
  if (!src || !documentRef?.body) return null;

  const overlay = documentRef.createElement('div');
  overlay.className = 'gif-lightbox-overlay';

  const modal = documentRef.createElement('div');
  modal.className = 'gif-lightbox-modal';

  const img = documentRef.createElement('img');
  img.className = 'gif-lightbox-img';
  img.src = src;
  img.alt = alt;

  const closeBtn = documentRef.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'gif-lightbox-close';
  closeBtn.setAttribute('aria-label', 'Fechar');
  closeBtn.innerHTML = CLOSE;

  modal.append(img, closeBtn);
  overlay.appendChild(modal);

  function close() {
    overlay.remove();
    documentRef.removeEventListener?.('keydown', onKey);
  }
  function onKey(event) {
    if (event.key === 'Escape') close();
  }

  overlay.addEventListener('click', (event) => {
    if (event.target === overlay) close();
  });
  closeBtn.addEventListener('click', close);
  documentRef.addEventListener?.('keydown', onKey);

  documentRef.body.appendChild(overlay);
  return overlay;
}
