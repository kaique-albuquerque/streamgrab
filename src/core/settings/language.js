/**
 * Idiomas suportados pela UI do Electron e resolução do idioma inicial.
 *
 * Ordem: preferência salva → primeiro idioma do sistema suportado → 'en'.
 */

export const SUPPORTED_LANGUAGES = Object.freeze(['pt', 'en', 'es']);
export const DEFAULT_LANGUAGE = 'en';

/** Normaliza um código BCP-47 para o prefixo primário lowercase ('pt-BR' → 'pt'). */
export function normalizeLanguageCode(code) {
  if (typeof code !== 'string') return '';
  return code.trim().toLowerCase().split(/[-_]/)[0] || '';
}

export function isSupportedLanguage(value) {
  return SUPPORTED_LANGUAGES.includes(normalizeLanguageCode(value));
}

/**
 * Resolve o idioma da UI.
 * @param {{ saved?: unknown, systemLanguages?: unknown }} [input]
 * @returns {'pt'|'en'|'es'}
 */
export function resolveLanguage({ saved, systemLanguages } = {}) {
  const savedCode = normalizeLanguageCode(saved);
  if (SUPPORTED_LANGUAGES.includes(savedCode)) return savedCode;
  if (Array.isArray(systemLanguages)) {
    for (const lang of systemLanguages) {
      const code = normalizeLanguageCode(lang);
      if (SUPPORTED_LANGUAGES.includes(code)) return code;
    }
  }
  return DEFAULT_LANGUAGE;
}
