/**
 * Dicionário pt completo (agregador dos módulos por domínio).
 * Cada módulo fica abaixo de 150 linhas (regra do projeto).
 */

import { pt_shell } from './pt/shell.js';
import { pt_video } from './pt/video.js';
import { pt_panels } from './pt/panels.js';
import { pt_transcribe } from './pt/transcribe.js';
import { pt_extras } from './pt/extras.js';

export const pt = Object.freeze({
  ...pt_shell,
  ...pt_video,
  ...pt_panels,
  ...pt_transcribe,
  ...pt_extras,
});
