/**
 * Slider elegante sobre <input type="number"> (progressive enhancement).
 *
 * O input numérico continua no DOM (fonte da verdade, visualmente oculto);
 * slider + chip editável escrevem nele e disparam input/change, então o
 * formulário de settings não muda. Chip permite valor exato (ex.: 3650 dias).
 */

function clampValue(input, raw) {
  const min = Number(input.min);
  const max = Number(input.max);
  let n = Number(raw);
  if (!Number.isFinite(n)) n = Number.isFinite(min) ? min : 0;
  if (Number.isFinite(min)) n = Math.max(min, n);
  if (Number.isFinite(max)) n = Math.min(max, n);
  return String(Math.round(n));
}

/** Enriquece um <input type="number"> com slider + chip. Idempotente. */
export function enhanceNumberInput(input, doc) {
  if (!input || input.dataset?.enhancedNumber === '1') return input?._customNumberHandle || null;
  const documentRef = doc || (typeof document !== 'undefined' ? document : null);
  if (!documentRef || !input.parentNode) return null;

  input.dataset.enhancedNumber = '1';
  input.classList.add('custom-number-native');
  input.setAttribute('aria-hidden', 'true');
  input.tabIndex = -1;

  const wrap = documentRef.createElement('div');
  wrap.className = 'custom-number';

  const range = documentRef.createElement('input');
  range.type = 'range';
  range.className = 'custom-number-range';
  range.min = input.min || '0';
  range.max = input.max || '100';
  range.step = input.step || '1';
  range.value = input.value || range.min;
  range.setAttribute('aria-hidden', 'true');
  range.tabIndex = -1;

  const chip = documentRef.createElement('input');
  chip.type = 'number';
  chip.className = 'custom-number-chip';
  chip.min = input.min || '';
  chip.max = input.max || '';
  chip.step = input.step || '1';
  chip.value = input.value || '';

  const minLabel = documentRef.createElement('span');
  minLabel.className = 'custom-number-bound';
  minLabel.textContent = input.min || '';
  const maxLabel = documentRef.createElement('span');
  maxLabel.className = 'custom-number-bound';
  maxLabel.textContent = input.max || '';

  wrap.append(minLabel, range, maxLabel, chip);

  function paintRange() {
    const min = Number(range.min);
    const max = Number(range.max);
    const value = Number(range.value);
    const pct = max > min ? ((value - min) / (max - min)) * 100 : 0;
    range.style.setProperty('--fill', `${Math.max(0, Math.min(100, pct))}%`);
  }

  function sync() {
    const value = clampValue(input, input.value);
    range.value = value;
    chip.value = value;
    chip.disabled = Boolean(input.disabled);
    range.disabled = Boolean(input.disabled);
    paintRange();
  }

  function commitFrom(source, value) {
    const next = clampValue(input, value);
    input.value = next;
    sync();
    input.dispatchEvent(new Event('input', { bubbles: true }));
    if (source === 'chip') input.dispatchEvent(new Event('change', { bubbles: true }));
  }

  range.addEventListener('input', () => commitFrom('range', range.value));
  range.addEventListener('change', () => {
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });
  chip.addEventListener('input', () => commitFrom('chip', chip.value));
  chip.addEventListener('change', () => commitFrom('chip', chip.value));

  input.parentNode.insertBefore(wrap, input.nextSibling);
  wrap.appendChild(input);

  const handle = {
    range,
    chip,
    sync,
    destroy() {
      wrap.replaceChildren();
      wrap.parentNode?.insertBefore(input, wrap);
      wrap.remove();
      delete input.dataset.enhancedNumber;
      input.classList.remove('custom-number-native');
      input.removeAttribute('aria-hidden');
      input.removeAttribute('tabindex');
      delete input._customNumberHandle;
    },
  };
  input._customNumberHandle = handle;
  sync();
  return handle;
}

/** Enriquece todos os <input type="number"> sob `root` (default: document). */
export function enhanceAllNumberInputs(root, doc) {
  const scope = root || (typeof document !== 'undefined' ? document : null);
  if (!scope || typeof scope.querySelectorAll !== 'function') return [];
  const documentRef = doc || (typeof document !== 'undefined' ? document : null);
  return [...scope.querySelectorAll('input[type="number"]')]
    .map((input) => enhanceNumberInput(input, documentRef))
    .filter(Boolean);
}
