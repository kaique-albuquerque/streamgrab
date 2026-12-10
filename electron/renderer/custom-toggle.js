/**
 * Switch deslizante sobre <input type="checkbox"> (progressive enhancement).
 *
 * O checkbox continua no DOM (fonte da verdade, visualmente oculto via CSS);
 * o switch é um botão role="switch" que alterna o checkbox e dispara
 * `change` — painéis e settings não mudam. Teclado: Espaço/Enter alternam.
 */

/** Enriquece um checkbox com switch deslizante. Idempotente. */
export function enhanceToggle(input, doc) {
  if (!input || input.dataset?.enhancedToggle === '1') return input?._customToggleHandle || null;
  const documentRef = doc || (typeof document !== 'undefined' ? document : null);
  if (!documentRef || !input.parentNode) return null;

  input.dataset.enhancedToggle = '1';
  input.classList.add('custom-toggle-native');
  input.setAttribute('aria-hidden', 'true');
  input.tabIndex = -1;

  const switchEl = documentRef.createElement('button');
  switchEl.type = 'button';
  switchEl.className = 'custom-toggle';
  switchEl.setAttribute('role', 'switch');
  const knob = documentRef.createElement('span');
  knob.className = 'custom-toggle-knob';
  switchEl.appendChild(knob);

  function sync() {
    switchEl.setAttribute('aria-checked', String(Boolean(input.checked)));
    switchEl.disabled = Boolean(input.disabled);
    switchEl.classList.toggle('is-on', Boolean(input.checked));
    switchEl.classList.toggle('is-disabled', Boolean(input.disabled));
  }

  function toggle() {
    if (input.disabled) return;
    input.checked = !input.checked;
    sync();
    input.dispatchEvent(new Event('change', { bubbles: true }));
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }

  switchEl.addEventListener('click', toggle);
  switchEl.addEventListener('keydown', (event) => {
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      toggle();
    }
  });

  input.parentNode.insertBefore(switchEl, input.nextSibling);

  const handle = {
    switch: switchEl,
    sync,
    destroy() {
      switchEl.remove();
      delete input.dataset.enhancedToggle;
      input.classList.remove('custom-toggle-native');
      input.removeAttribute('aria-hidden');
      input.removeAttribute('tabindex');
      delete input._customToggleHandle;
    },
  };
  input._customToggleHandle = handle;
  sync();
  return handle;
}

/** Enriquece todos os checkboxes sob `root` (default: document). */
export function enhanceAllToggles(root, doc) {
  const scope = root || (typeof document !== 'undefined' ? document : null);
  if (!scope || typeof scope.querySelectorAll !== 'function') return [];
  const documentRef = doc || (typeof document !== 'undefined' ? document : null);
  return [...scope.querySelectorAll('input[type="checkbox"]')]
    .map((input) => enhanceToggle(input, documentRef))
    .filter(Boolean);
}
