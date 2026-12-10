/**
 * Defaults e schema de validação dos settings.
 *
 * Nota de privacidade: settings não contém URLs/cookies — apenas preferências.
 */

/** Defaults de configuração. `defaultDir: ''` = diretorio do sistema. */
export const DEFAULT_SETTINGS = Object.freeze({
  defaultDir: '',
  maxConcurrentDownloads: 3,
  turbo: false,
  turboChunks: 8,
  smartTurbo: false,
  defaultQuality: 'best',
  videoContainer: 'mp4', // SPEC-11: 'mp4' | 'mkv' — formato do arquivo final
  audio: 'original',
  audioExtract: 'off', // P13: 'off' | 'm4a' | 'mp3' — extrai áudio no download
  notifications: true,
  clipboardWatch: true,
  tutorialCompleted: false, // SPEC-02: tour interativo na primeira execução
  theme: 'system',
  // language NÃO tem default materializado: sem valor salvo = usuário ainda
  // não escolheu → o Electron resolve pelo idioma do sistema (fallback en).
  // Se entrasse aqui como 'en', o merge do storage gravaria esse default no
  // arquivo e ele seria confundido com escolha explícita do usuário.
  onComplete: '',
  historyRetentionDays: 0,
  // SPEC-09: Transcrição de vídeo
  transcribe: false,
  transcribeLang: 'pt',
  transcribeModel: 'small',
  transcribeTimestamps: true,
  // SPEC-10: Tradução local de legendas
  translateModel: 'qwen3-4b',
  translateCharsPerSecond: 17,
  // Backends segmentados (HLS/DASH). Ligados por padrao: sem eles o DASH
  // cai no FFmpeg direto, que nao monta init+media sozinho.
  features: { hlsSegments: true, dashSegments: true },
});

/** Tipo e limites de cada chave conhecida. */
export const SCHEMA = {
  defaultDir: { type: 'string', clamp: null },
  maxConcurrentDownloads: { type: 'number', clamp: [1, 16] },
  turbo: { type: 'boolean', clamp: null },
  turboChunks: { type: 'number', clamp: [1, 100] },
  smartTurbo: { type: 'json', clamp: null },
  defaultQuality: { type: 'string', clamp: null },
  videoContainer: { type: 'string', clamp: null },
  audio: { type: 'string', clamp: null },
  audioExtract: { type: 'string', clamp: null },
  notifications: { type: 'boolean', clamp: null },
  clipboardWatch: { type: 'boolean', clamp: null },
  tutorialCompleted: { type: 'boolean', clamp: null },
  theme: { type: 'string', clamp: null },
  language: { type: 'string', clamp: null },
  onComplete: { type: 'string', clamp: null },
  historyRetentionDays: { type: 'number', clamp: [0, 3650] },
  // SPEC-09: Transcrição de vídeo
  transcribe: { type: 'boolean', clamp: null },
  transcribeLang: { type: 'string', clamp: null },
  transcribeModel: { type: 'string', clamp: null },
  transcribeTimestamps: { type: 'boolean', clamp: null },
  // SPEC-10: Tradução local de legendas
  translateModel: { type: 'string', clamp: null },
  translateCharsPerSecond: { type: 'number', clamp: [10, 40] },
  features: { type: 'json', clamp: null },
};
