/**
 * Toast global de sucesso/erro (canto inferior direito, auto-dismiss).
 *
 * Uso: showToast(mensagem, { kind: 'success' | 'error' | 'info', doc? })
 * Retorna o elemento criado (ou null sem mensagem/doc).
 */

const ICONS = {
  success: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>',
  error: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>',
  info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 8h.01M12 11v5"/></svg>',
};

const CLOSE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>';

export function showToast(message, { kind = 'info', doc, timeout = 4000 } = {}) {
  const text = String(message || '').trim();
  if (!text) return null;
  const documentRef = doc || (typeof document !== 'undefined' ? document : null);
  if (!documentRef?.body) return null;

  const toast = documentRef.createElement('div');
  toast.className = `toast is-${kind}`;
  toast.setAttribute('role', kind === 'error' ? 'alert' : 'status');

  const icon = documentRef.createElement('span');
  icon.className = 'toast-icon';
  icon.innerHTML = ICONS[kind] || ICONS.info;

  const label = documentRef.createElement('span');
  label.className = 'toast-text';
  label.textContent = text;

  const closeBtn = documentRef.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'toast-close';
  closeBtn.setAttribute('aria-label', 'Fechar');
  closeBtn.innerHTML = CLOSE;

  let dismissed = false;
  function dismiss() {
    if (dismissed) return;
    dismissed = true;
    toast.classList.add('is-leaving');
    setTimeout(() => toast.remove(), 220);
  }
  closeBtn.addEventListener('click', dismiss);
  toast.addEventListener('click', (event) => {
    if (event.target === closeBtn || closeBtn.contains?.(event.target)) dismiss();
  });

  toast.append(icon, label, closeBtn);
  documentRef.body.appendChild(toast);
  if (typeof requestAnimationFrame === 'function') {
    requestAnimationFrame(() => toast.classList.add('is-visible'));
  } else {
    toast.classList.add('is-visible');
  }
  if (timeout > 0) setTimeout(dismiss, timeout);
  return toast;
}
