/**
 * Integração do i18n com o DOM: applyI18n, troca imediata e init.
 * Importa o estado de core.js; nenhum acesso a DOM no carregamento.
 */

import {
  t,
  getLocaleTag,
  setCurrentLanguage,
} from './core.js';
import {
  DEFAULT_LANGUAGE,
  isSupportedLanguage,
  normalizeLanguageCode,
  resolveLanguage,
} from '../../../src/core/settings/language.js';

/** Aplica as traduções nos elementos marcados dentro de `root` (default: document). */
export function applyI18n(root) {
  const scope = root || (typeof document !== 'undefined' ? document : null);
  if (!scope || typeof scope.querySelectorAll !== 'function') return;

  for (const el of scope.querySelectorAll('[data-i18n]')) {
    el.textContent = t(el.dataset.i18n);
  }
  for (const el of scope.querySelectorAll('[data-i18n-html]')) {
    el.innerHTML = t(el.dataset.i18nHtml);
  }
  for (const el of scope.querySelectorAll('[data-i18n-attr]')) {
    for (const pair of String(el.dataset.i18nAttr || '').split(';')) {
      const [attr, key] = pair.split(':').map((s) => s.trim());
      if (attr && key) el.setAttribute(attr, t(key));
    }
  }
  // Dropdowns customizados: ressincroniza rótulo/itens com as options traduzidas.
  for (const select of scope.querySelectorAll('select[data-enhanced="1"]')) {
    select._customSelectHandle?.sync?.();
  }
}

/**
 * Troca o idioma da UI: valida, persiste (settings), atualiza <html lang>,
 * reaplica no documento e notifica os painéis via evento DOM.
 * @returns {Promise<boolean>} true se o idioma mudou (ou foi reaplicado).
 */
export async function setLanguage(lang, { api, doc } = {}) {
  if (!isSupportedLanguage(lang)) return false;
  const next = normalizeLanguageCode(lang);
  const changed = setCurrentLanguage(next);

  const docRef = doc || (typeof document !== 'undefined' ? document : null);
  if (docRef?.documentElement) {
    docRef.documentElement.lang = getLocaleTag(next);
  }

  const apiRef = api || (typeof window !== 'undefined' ? window.api : null);
  try {
    await apiRef?.settingsUpdate?.({ language: next });
  } catch {
    // Persistência é best-effort: a UI troca mesmo se o IPC falhar.
  }

  applyI18n(docRef);
  if (docRef && typeof docRef.dispatchEvent === 'function' && typeof CustomEvent !== 'undefined') {
    docRef.dispatchEvent(new CustomEvent('streamgrab:language-changed', { detail: { language: next } }));
  }
  return changed;
}

/**
 * Resolve e aplica o idioma inicial: settings salvo → idioma do sistema
 * (via IPC do main) → en. Deve rodar antes/depois do load dos templates;
 * `applyI18n` é chamado de novo após cada template inserido.
 */
export async function initI18n({ api, doc } = {}) {
  const apiRef = api || (typeof window !== 'undefined' ? window.api : null);
  const docRef = doc || (typeof document !== 'undefined' ? document : null);

  let saved = null;
  let systemLanguages = [];
  try {
    const settings = await apiRef?.settingsGet?.();
    saved = settings?.language ?? null;
  } catch { /* segue para o sistema */ }
  try {
    const sys = await apiRef?.getSystemLanguage?.();
    systemLanguages = Array.isArray(sys?.languages) ? sys.languages : [];
    if (!saved && sys?.resolved) saved = sys.resolved;
  } catch { /* segue para o fallback */ }

  // Migração do default injetado: 'en' salvo com sistema pt/es era o antigo
  // default materializado pelo merge, não escolha — o sistema vence.
  const fromSystem = resolveLanguage({ systemLanguages });
  const effectiveSaved = saved === 'en' && fromSystem !== 'en' ? null : saved;
  const resolved = resolveLanguage({ saved: effectiveSaved, systemLanguages });
  setCurrentLanguage(resolved);
  if (docRef?.documentElement) {
    docRef.documentElement.lang = getLocaleTag(resolved);
  }
  applyI18n(docRef);
  return resolved;
}

export { DEFAULT_LANGUAGE };
