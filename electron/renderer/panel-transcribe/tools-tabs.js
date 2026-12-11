/**
 * Sub-guias da área de ferramentas (Transcrever · Traduzir · Converter).
 *
 * Pills no topo da view; só o painel ativo é visível. A última sub-guia
 * usada persiste em localStorage (mesmo padrão do tema).
 */

export const TOOL_TABS = ['transcribe', 'translate', 'convert'];
const STORAGE_KEY = 'sg-tool-tab';

function defaultStorage() {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

/**
 * Cria o controlador de sub-guias.
 * @param {{ doc?: Document, storage?: Storage|null, onSwitch?: Function }} [deps]
 */
export function createToolsTabs({ doc, storage, onSwitch } = {}) {
  const docRef = doc || (typeof document !== 'undefined' ? document : null);
  const store = storage === undefined ? defaultStorage() : storage;
  let active = 'transcribe';

  function readSaved() {
    try {
      const saved = store?.getItem?.(STORAGE_KEY);
      return TOOL_TABS.includes(saved) ? saved : 'transcribe';
    } catch {
      return 'transcribe';
    }
  }

  function persist(name) {
    try { store?.setItem?.(STORAGE_KEY, name); } catch { /* best-effort */ }
  }

  function switchToolTab(name) {
    if (!TOOL_TABS.includes(name)) return active;
    active = name;
    persist(name);
    if (docRef) {
      // NodeList real não tem .find() — converter para array antes de buscar.
      const buttons = [...(docRef.querySelectorAll?.('[data-tool-tab]') || [])];
      for (const tab of TOOL_TABS) {
        const btn = buttons.find((el) => el.dataset?.toolTab === tab);
        btn?.classList?.toggle?.('active', tab === name);
        btn?.setAttribute?.('aria-selected', String(tab === name));
        const panel = docRef.getElementById?.(`tool-panel-${tab}`);
        if (panel) panel.hidden = tab !== name;
      }
    }
    onSwitch?.(name);
    return active;
  }

  let bound = false;
  function bind() {
    if (!docRef || bound) return;
    bound = true;
    for (const btn of docRef.querySelectorAll?.('[data-tool-tab]') || []) {
      btn.addEventListener?.('click', () => switchToolTab(btn.dataset.toolTab));
    }
    switchToolTab(readSaved());
  }

  return {
    switchToolTab,
    getActive: () => active,
    bind,
  };
}
