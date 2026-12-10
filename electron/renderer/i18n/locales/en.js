/**
 * Dicionário en completo (agregador dos módulos por domínio).
 * Cada módulo fica abaixo de 150 linhas (regra do projeto).
 */

import { en_shell } from './en/shell.js';
import { en_video } from './en/video.js';
import { en_panels } from './en/panels.js';
import { en_transcribe } from './en/transcribe.js';
import { en_extras } from './en/extras.js';

export const en = Object.freeze({
  ...en_shell,
  ...en_video,
  ...en_panels,
  ...en_transcribe,
  ...en_extras,
});
