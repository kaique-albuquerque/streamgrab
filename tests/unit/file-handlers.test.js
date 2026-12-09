/**
 * Testes dos handlers IPC de download de arquivos (file:*).
 */
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';

mock.module('electron', {
  namedExports: {
    BrowserWindow: { getAllWindows: () => [] },
    ipcMain: { handle() {} },
    app: { getPath: () => '/tmp' },
  },
});

async function loadHandlers() {
  const ipcHandlers = new Map();
  const electron = await import('electron');
  electron.ipcMain.handle = (channel, handler) => {
    ipcHandlers.set(channel, handler);
  };
  const { registerFileHandlers } = await import('../../electron/ipc/file-handlers.js');
  registerFileHandlers();
  return ipcHandlers;
}

test('registra os canais file:*', async () => {
  const handlers = await loadHandlers();
  assert.ok(handlers.has('file:probe'), 'canal file:probe ausente');
  assert.ok(handlers.has('file:start'), 'canal file:start ausente');
  assert.ok(handlers.has('file:cancel'), 'canal file:cancel ausente');
});

test('file:start rejeita payload invalido sem iniciar download', async () => {
  const handlers = await loadHandlers();
  const res = await handlers.get('file:start')(null, { url: 'file:///etc/passwd' });
  assert.equal(res.ok, false);
});

test('file:cancel de jobId desconhecido retorna erro tipado', async () => {
  const handlers = await loadHandlers();
  const res = await handlers.get('file:cancel')(null, { jobId: 'nao-existe' });
  assert.equal(res.ok, false);
});
