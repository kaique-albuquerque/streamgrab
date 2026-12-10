/**
 * Dicionário es completo (agregador dos módulos por domínio).
 * Cada módulo fica abaixo de 150 linhas (regra do projeto).
 */

import { es_shell } from './es/shell.js';
import { es_video } from './es/video.js';
import { es_panels } from './es/panels.js';
import { es_transcribe } from './es/transcribe.js';
import { es_extras } from './es/extras.js';

export const es = Object.freeze({
  ...es_shell,
  ...es_video,
  ...es_panels,
  ...es_transcribe,
  ...es_extras,
});
