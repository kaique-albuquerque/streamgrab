/**
 * Registro dos handlers IPC, agrupados por domínio.
 */

import { registerAppHandlers } from '../ipc/app-handlers.js';
import { registerPlaylistHandlers } from '../ipc/playlist-handlers.js';
import { registerQueueHandlers } from '../ipc/queue-handlers.js';
import { registerPreviewHandlers } from '../ipc/preview-handlers.js';
import { registerHistoryHandlers, registerSettingsHandlers } from '../ipc/history-handlers.js';
import { registerTranscribeHandlers } from '../ipc/transcribe-handlers.js';
import { registerConvertStartHandler, registerConvertCancelHandler } from '../ipc/convert-handlers.js';
import { registerTranslateHandlers } from '../ipc/translate-handlers.js';
import { registerFileHandlers } from '../ipc/file-handlers.js';

/** Registra todos os handlers IPC de uma vez. */
export function registerAllHandlers(clipboardWatcher) {
  registerAppHandlers(clipboardWatcher);
  registerPlaylistHandlers();
  registerQueueHandlers();
  registerPreviewHandlers();
  registerHistoryHandlers();
  registerSettingsHandlers({ clipboardWatcher });
  registerTranscribeHandlers();
  registerConvertStartHandler();
  registerConvertCancelHandler();
  registerTranslateHandlers();
  registerFileHandlers();
}
