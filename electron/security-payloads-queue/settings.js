/**
 * Validação do payload de `settings:update`.
 */

import { isSafeAbsolutePath } from '../security-primitives.js';
import { isKnownModel } from '../../src/transcribe/model-manager.js';
import { isKnownTranslateModel } from '../../src/translate/model-manager.js';
import { isDefaultQuality } from '../../src/core/settings/default-quality.js';
import { isSupportedLanguage, normalizeLanguageCode } from '../../src/core/settings/language.js';

const SETTINGS_KEYS = new Set([
  'language',
  'defaultDir',
  'maxConcurrentDownloads',
  'turbo',
  'turboChunks',
  'smartTurbo',
  'defaultQuality',
  'videoContainer',
  'audio',
  'audioExtract',
  'notifications',
  'theme',
  'historyRetentionDays',
  'clipboardWatch',
  'tutorialCompleted',
  'transcribeLang',
  'transcribeModel',
  'translateModel',
  'translateCharsPerSecond',
]);

function isIntInRange(value, min, max) {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;
}

/**
 * Valida o payload de `settings:update`: objeto plano com chaves conhecidas;
 * defaultDir, quando preenchido, deve ser caminho absoluto seguro.
 */
export function validateSettingsPayload(payload = {}) {
  if (payload === null || typeof payload !== 'object' || Array.isArray(payload)) return null;
  const clean = {};
  for (const [key, value] of Object.entries(payload)) {
    if (!SETTINGS_KEYS.has(key)) continue;
    if (key === 'defaultDir') {
      const dir = typeof value === 'string' ? value.trim() : '';
      if (dir && !isSafeAbsolutePath(dir)) return null;
      clean[key] = dir;
    } else if (key === 'maxConcurrentDownloads') {
      if (!isIntInRange(value, 1, 16)) continue;
      clean[key] = value;
    } else if (key === 'historyRetentionDays') {
      if (!isIntInRange(value, 0, 3650)) continue;
      clean[key] = value;
    } else if (key === 'turboChunks') {
      // Teto real do engine (normalizeTurboChunks): 1-32, igual ao slider e
      // ao schema. Fora da faixa ignora a chave sem rejeitar o payload.
      if (!isIntInRange(value, 1, 32)) continue;
      clean[key] = value;
    } else if (key === 'audioExtract') {
      const mode = typeof value === 'string' ? value.trim().toLowerCase() : '';
      if (!['off', 'm4a', 'mp3'].includes(mode)) return null;
      clean[key] = mode;
    } else if (key === 'videoContainer') {
      const container = typeof value === 'string' ? value.trim().toLowerCase() : '';
      if (!['mp4', 'mkv'].includes(container)) return null;
      clean[key] = container;
    } else if (key === 'turbo' || key === 'audio' || key === 'notifications') {
      if (typeof value !== 'boolean' && typeof value !== 'string') return null;
      clean[key] = value;
    } else if (key === 'tutorialCompleted') {
      if (typeof value !== 'boolean') return null;
      clean[key] = value;
    } else if (key === 'clipboardWatch') {
      if (typeof value !== 'boolean') return null;
      clean[key] = value;
    } else if (key === 'smartTurbo') {
      if (typeof value !== 'boolean' && !(value && typeof value === 'object' && !Array.isArray(value))) return null;
      clean[key] = value;
    } else if (key === 'transcribeModel') {
      const model = typeof value === 'string' ? value.trim().toLowerCase() : '';
      if (!isKnownModel(model)) return null;
      clean[key] = model;
    } else if (key === 'translateModel') {
      const model = typeof value === 'string' ? value.trim().toLowerCase() : '';
      if (!isKnownTranslateModel(model)) return null;
      clean[key] = model;
    } else if (key === 'translateCharsPerSecond') {
      if (!isIntInRange(value, 10, 40)) return null;
      clean[key] = value;
    } else if (key === 'language') {
      if (!isSupportedLanguage(value)) return null;
      clean[key] = normalizeLanguageCode(value);
    } else if (key === 'defaultQuality') {
      // Vazio = arquivo antigo do campo livre: ignora a chave em vez de
      // rejeitar o payload inteiro (o select assume 'best' ao renderizar).
      if (value === '') continue;
      if (!isDefaultQuality(value)) return null;
      clean[key] = value;
    } else if (key === 'transcribeLang') {
      const lang = typeof value === 'string' ? value.trim().toLowerCase() : '';
      if (!/^(auto|[a-z]{2,3})$/.test(lang)) return null;
      clean[key] = lang;
    } else {
      clean[key] = value;
    }
  }
  return clean;
}
