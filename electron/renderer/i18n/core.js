/**
 * Estado i18n do renderer (pt/en/es): idioma atual, `t()` e formatação.
 * Sem acesso a DOM no carregamento — importável em Node (testes).
 */

import { pt } from './locales/pt.js';
import { en } from './locales/en.js';
import { es } from './locales/es.js';
import {
  SUPPORTED_LANGUAGES,
  DEFAULT_LANGUAGE,
  isSupportedLanguage,
  normalizeLanguageCode,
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

/** Troca o idioma da instância compartilhada (valida e normaliza). */
export function setCurrentLanguage(lang) {
  return shared.setLanguage(lang);
}
