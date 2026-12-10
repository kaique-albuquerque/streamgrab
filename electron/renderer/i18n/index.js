/**
 * Barrel do i18n do renderer: estado/tradução (core.js) + DOM (dom.js).
 * Mantém a API pública usada pelos painéis: t, getLanguage, setLanguage,
 * applyI18n, initI18n, createI18n, formatMessage, getLocaleTag, LOCALES.
 */

export {
  SUPPORTED_LANGUAGES,
  DEFAULT_LANGUAGE,
  LOCALES,
  getLocaleTag,
  formatMessage,
  createI18n,
  t,
  getLanguage,
  getLocaleTagForCurrent,
  setCurrentLanguage,
} from './core.js';

export { applyI18n, setLanguage, initI18n } from './dom.js';
