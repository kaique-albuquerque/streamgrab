/**
 * Idiomas suportados pela tradução de legendas (.srt).
 *
 * Conjunto fechado usado pela UI (seletores de origem/destino), pela
 * validação de segurança do IPC e pelo prompt do LLM. Os modelos Qwen são
 * multilíngues — o limite é de configuração, não de capacidade.
 */

export const TRANSLATE_LANGUAGES = Object.freeze({
  pt: 'português brasileiro',
  en: 'inglês',
  es: 'espanhol',
  fr: 'francês',
  it: 'italiano',
});

export const DEFAULT_SOURCE_LANGUAGE = 'en';
export const DEFAULT_TARGET_LANGUAGE = 'pt';

/** Normaliza um código ('pt-BR', 'ES-419') para o prefixo suportado. */
export function normalizeTranslateLanguage(value, fallback = DEFAULT_TARGET_LANGUAGE) {
  const code = String(value || '').trim().toLowerCase().split(/[-_]/)[0];
  return code in TRANSLATE_LANGUAGES ? code : fallback;
}

export function isTranslateLanguage(value) {
  return String(value || '') in TRANSLATE_LANGUAGES;
}

/** Nome legível do idioma para o prompt (fallback: o próprio código). */
export function languageName(code) {
  return TRANSLATE_LANGUAGES[normalizeTranslateLanguage(code)] || String(code || '');
}
