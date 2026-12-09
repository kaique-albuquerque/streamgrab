import assert from 'node:assert/strict';
import { test } from 'node:test';
import fs from 'node:fs';

test('VIEWS inclui files e template files.html existe com ids do painel', async () => {
  const { VIEWS } = await import('../../electron/renderer/panel-constants.js');
  assert.ok(VIEWS.includes('files'));
  const html = fs.readFileSync(new URL('../../electron/templates/files.html', import.meta.url), 'utf8');
  for (const id of ['view-files', 'fileUrl', 'fileProbeBtn', 'fileStartBtn', 'fileCancelBtn']) {
    assert.ok(html.includes(`id="${id}"`), `template sem #${id}`);
  }
});
