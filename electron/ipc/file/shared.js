/**
 * Helpers dos handlers IPC de arquivos: broadcast de progresso,
 * resposta de erro tipada e resolução do caminho de saída.
 */

import fs from 'node:fs';
import path from 'node:path';
import { BrowserWindow } from 'electron';

import { friendlyReport } from '../../../src/core/errors.js';

export function broadcastFileProgress(data) {
  for (const win of BrowserWindow.getAllWindows()) {
    if (!win.isDestroyed()) win.webContents.send('file:progress', data);
  }
}

export function errorResponse(err) {
  const report = friendlyReport(err);
  return {
    ok: false,
    error: {
      message: report?.message || err?.message || 'Erro no download de arquivo.',
      suggestedAction: report?.suggestedAction || '',
      code: err?.code || '',
    },
  };
}

export function invalidFilePayloadResponse(message, suggestedAction, code) {
  return { ok: false, error: { message, suggestedAction, code } };
}

export function resolveOutputPath(outputDir, filename, overwriteAction) {
  const output = path.join(outputDir, filename);
  if (!fs.existsSync(output)) return { output };
  if (overwriteAction === 'cancel') {
    const err = new Error(`Arquivo já existe: ${filename}`);
    err.code = 'FILE_EXISTS';
    throw err;
  }
  if (overwriteAction === 'overwrite') return { output };
  if (fs.existsSync(`${output}.resume.json`)) return { output };
  const ext = path.extname(filename);
  const base = ext ? filename.slice(0, -ext.length) : filename;
  for (let i = 1; i < 1000; i++) {
    const candidate = path.join(outputDir, `${base} (${i})${ext}`);
    if (!fs.existsSync(candidate)) return { output: candidate };
  }
  const err = new Error('Não foi possível gerar um nome livre para o arquivo.');
  err.code = 'FILE_EXISTS';
  throw err;
}
