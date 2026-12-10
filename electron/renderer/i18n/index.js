/**
 * Núcleo i18n do renderer (pt/en/es).
 *
 * - Dicionários próprios, sem dependência (CSP `script-src 'self'`).
 * - `t(key, params)` com interpolação `{nome}` e fallback en → chave.
 * - `applyI18n(root)` traduz elementos com data-i18n / data-i18n-html /
 *   data-i18n-attr="attr:chave;attr2:chave2".
 * - `setLanguage(lang)` valida, persiste via settings, atualiza <html lang>,
 *   reaplica no documento e dispara `streamgrab:language-changed`.
 * - `initI18n()` resolve o idioma inicial (settings salvo → sistema → en).
 *
 * O módulo é importável em Node (testes): nenhum acesso a DOM/window no
 * carregamento — só dentro das funções que recebem `root`/`doc`.
 */

import { pt } from './locales/pt.js';
import { en } from './locales/en.js';
import { es } from './locales/es.js';
import {
  SUPPORTED_LANGUAGES,
  DEFAULT_LANGUAGE,
  isSupportedLanguage,
  normalizeLanguageCode,
  resolveLanguage,
} from '../../../src/core/settings/language.js';

export { SUPPORTED_LANGUAGES, DEFAULT_LANGUAGE };

export const LOCALES = Object.freeze({ pt, en, es });

const LOCALE_TAGS = { pt: 'pt-BR', en: 'en-US', es: 'es-ES' };

export function getLocaleTag(lang) {
  return LOCALE_TAGS[normalizeLanguageCode(lang)] || LOCALE_TAGS[DEFAULT_LANGUAGE];
}

/** Interpola `{nome}` em `template` a partir de `params` (ausentes ficam literais). */
export function formatMessage(template, params = {}) {
  return String(template).replace(/\{(\w+)\}/g, (match, name) =>
    (params && Object.prototype.hasOwnProperty.call(params, name) ? String(params[name]) : match));
}

/**
 * Cria uma instância isolada de i18n (testável sem DOM).
 * @param {{ initial?: string }} [opts]
 */
export function createI18n({ initial = DEFAULT_LANGUAGE } = {}) {
  let current = isSupportedLanguage(initial) ? normalizeLanguageCode(initial) : DEFAULT_LANGUAGE;

  function translate(key, params) {
    const dict = LOCALES[current] || LOCALES[DEFAULT_LANGUAGE];
    const template = dict[key] ?? LOCALES[DEFAULT_LANGUAGE][key] ?? key;
    return formatMessage(template, params);
  }

  function changeLanguage(lang) {
    if (!isSupportedLanguage(lang)) return false;
    current = normalizeLanguageCode(lang);
    return true;
  }

  return {
    t: translate,
    setLanguage: changeLanguage,
    getLanguage: () => current,
    getLocaleTag: () => getLocaleTag(current),
  };
}

// Instância compartilhada do renderer.
const shared = createI18n();

export function t(key, params) {
  return shared.t(key, params);
}

export function getLanguage() {
  return shared.getLanguage();
}

export function getLocaleTagForCurrent() {
  return shared.getLocaleTag();
}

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
}

/**
 * Troca o idioma da UI: valida, persiste (settings), atualiza <html lang>,
 * reaplica no documento e notifica os painéis via evento DOM.
 * @returns {Promise<boolean>} true se o idioma mudou (ou foi reaplicado).
 */
export async function setLanguage(lang, { api, doc } = {}) {
  if (!isSupportedLanguage(lang)) return false;
  const next = normalizeLanguageCode(lang);
  const changed = next !== shared.getLanguage();
  shared.setLanguage(next);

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

  const resolved = resolveLanguage({ saved, systemLanguages });
  shared.setLanguage(resolved);
  if (docRef?.documentElement) {
    docRef.documentElement.lang = getLocaleTag(resolved);
  }
  applyI18n(docRef);
  return resolved;
}
