import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  isSafeHttpUrl,
  isSafeMediaSelection,
  isValidTaskId,
  isValidBrowserSpec,
  sanitizeDownloadFilename,
  isAbsolutePath,
  isSafeAbsolutePath,
  sanitizeHeaders,
  validateAnalyzePayload,
  validateDownloadPayload,
  validateCancelPayload,
  validateRevealPayload,
  isPathWithin,
  isValidJobId,
  validateJobIdPayload,
  validateHistoryIdPayload,
  validateHistoryExportPayload,
  validateQueueEnqueuePayload,
  validateBatchEnqueuePayload,
  validateSettingsPayload,
  validateExportLogsPayload,
  validateDiskSpacePayload,
  validatePreviewFilePathPayload,
  registerRevealRoot,
} from '../../electron/security.js';

// ---------------------------------------------------------------------------
// isSafeHttpUrl (URLs não confiáveis — seção 24)
// ---------------------------------------------------------------------------

test('isSafeHttpUrl aceita http/https', () => {
  assert.equal(isSafeHttpUrl('https://example.com/video.m3u8'), true);
  assert.equal(isSafeHttpUrl('http://example.com/stream'), true);
  assert.equal(isSafeHttpUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ'), true);
});

test('isSafeHttpUrl rejeita protocolos perigosos e não-URLs', () => {
  assert.equal(isSafeHttpUrl('file:///etc/passwd'), false);
  assert.equal(isSafeHttpUrl('javascript:alert(1)'), false);
  assert.equal(isSafeHttpUrl('data:text/html,<script>1</script>'), false);
  assert.equal(isSafeHttpUrl('ftp://example.com/file'), false);
  assert.equal(isSafeHttpUrl('gopher://example.com'), false);
  assert.equal(isSafeHttpUrl(''), false);
  assert.equal(isSafeHttpUrl('not a url'), false);
  assert.equal(isSafeHttpUrl('C:\\Windows\\system32'), false);
  assert.equal(isSafeHttpUrl('/etc/passwd'), false);
  assert.equal(isSafeHttpUrl(null), false);
  assert.equal(isSafeHttpUrl(undefined), false);
  assert.equal(isSafeHttpUrl(123), false);
});

test('isSafeMediaSelection aceita URL segura e seletor interno do yt-dlp', () => {
  assert.equal(isSafeMediaSelection('https://example.com/video.mp4'), true);
  assert.equal(isSafeMediaSelection('ytdlp-format:137'), true);
  assert.equal(isSafeMediaSelection('ytdlp-format:248.webm'), true);
});

test('isSafeMediaSelection rejeita seletores perigosos', () => {
  assert.equal(isSafeMediaSelection('javascript:alert(1)'), false);
  assert.equal(isSafeMediaSelection('file:///etc/passwd'), false);
  assert.equal(isSafeMediaSelection('ytdlp-format:'), false);
});

// ---------------------------------------------------------------------------
// isValidTaskId
// ---------------------------------------------------------------------------

test('isValidTaskId aceita ids de aba restritos', () => {
  assert.equal(isValidTaskId('tab-1'), true);
  assert.equal(isValidTaskId('job_abc-123'), true);
  assert.equal(isValidTaskId('a'.repeat(64)), true);
});

test('isValidTaskId rejeita ids com caracteres especiais ou grandes demais', () => {
  assert.equal(isValidTaskId(''), false);
  assert.equal(isValidTaskId('tab-1; rm -rf /'), false);
  assert.equal(isValidTaskId('tab 1'), false);
  assert.equal(isValidTaskId('a'.repeat(65)), false);
  assert.equal(isValidTaskId('../../etc'), false);
  assert.equal(isValidTaskId(null), false);
  assert.equal(isValidTaskId(42), false);
});

// ---------------------------------------------------------------------------
// sanitizeDownloadFilename (path traversal / separadores — seção 24)
// ---------------------------------------------------------------------------

test('sanitizeDownloadFilename limpa caracteres inválidos', () => {
  assert.equal(sanitizeDownloadFilename('video'), 'video');
  assert.equal(sanitizeDownloadFilename('  meu vídeo  '), 'meu vídeo');
  assert.equal(sanitizeDownloadFilename('a:b?c'), 'a_b_c');
  assert.equal(sanitizeDownloadFilename('a*b|c'), 'a_b_c');
});

test('sanitizeDownloadFilename rejeita separadores e traversal', () => {
  assert.equal(sanitizeDownloadFilename(''), '');
  assert.equal(sanitizeDownloadFilename('   '), '');
  assert.equal(sanitizeDownloadFilename('..'), '');
  assert.equal(sanitizeDownloadFilename('../etc/passwd'), '');
  assert.equal(sanitizeDownloadFilename('..\\..\\win'), '');
  assert.equal(sanitizeDownloadFilename('a/b'), '');
  assert.equal(sanitizeDownloadFilename('a\\b'), '');
  assert.equal(sanitizeDownloadFilename(null), '');
  assert.equal(sanitizeDownloadFilename(undefined), '');
});

// ---------------------------------------------------------------------------
// isAbsolutePath / isSafeAbsolutePath (path traversal)
// ---------------------------------------------------------------------------

test('isAbsolutePath reconhece paths absolutos Windows e POSIX', () => {
  assert.equal(isAbsolutePath('C:\\Users\\teste\\Downloads'), true);
  assert.equal(isAbsolutePath('c:/Users/teste'), true);
  assert.equal(isAbsolutePath('/home/user/Downloads'), true);
  assert.equal(isAbsolutePath('relative/path'), false);
  assert.equal(isAbsolutePath('Downloads'), false);
  assert.equal(isAbsolutePath(''), false);
});

test('isSafeAbsolutePath rejeita segmentos ..', () => {
  assert.equal(isSafeAbsolutePath('C:\\Users\\teste\\Downloads'), true);
  assert.equal(isSafeAbsolutePath('/home/user'), true);
  assert.equal(isSafeAbsolutePath('C:\\Users\\..\\Windows'), false);
  assert.equal(isSafeAbsolutePath('/etc/../passwd'), false);
  assert.equal(isSafeAbsolutePath('relative'), false);
});

test('isPathWithin verifica subcaminhos', () => {
  assert.equal(isPathWithin('C:\\Users\\a\\Downloads\\v.mp4', 'C:\\Users\\a\\Downloads'), true);
  assert.equal(isPathWithin('C:\\Users\\a\\Downloads', 'C:\\Users\\a\\Downloads'), true);
  assert.equal(isPathWithin('C:\\Users\\a\\Other\\v.mp4', 'C:\\Users\\a\\Downloads'), false);
  assert.equal(isPathWithin('/home/a/v.mp4', '/home/a'), true);
  assert.equal(isPathWithin('/home/ab/v.mp4', '/home/a'), false);
  assert.equal(isPathWithin('', '/home/a'), false);
  assert.equal(isPathWithin('/home/a/v.mp4', ''), false);
  assert.equal(isPathWithin('   ', '/home/a'), false);
  assert.equal(isPathWithin(null, '/home/a'), false);
  assert.equal(isPathWithin('/home/a/v.mp4', undefined), false);
});

// ---------------------------------------------------------------------------
// sanitizeHeaders (HTTP Header / CRLF Injection & Pollution)
// ---------------------------------------------------------------------------

test('sanitizeHeaders limpa headers perigosos, CRLF e propriedades de protótipo', () => {
  const input = JSON.parse(
    '{"User-Agent": "Mozilla/5.0\\r\\nX-Injected: true", "Referer": "https://example.com\\nSet-Cookie: evil=1", "X-Valid": "ok", "Invalid Key": "val", "constructor": "bad"}'
  );
  const clean = sanitizeHeaders(input);

  assert.equal(clean['User-Agent'], 'Mozilla/5.0X-Injected: true');
  assert.equal(clean['Referer'], 'https://example.comSet-Cookie: evil=1');
  assert.equal(clean['X-Valid'], 'ok');
  assert.equal(clean['Invalid Key'], undefined);
  assert.equal(Object.hasOwn(clean, 'constructor'), false);
  assert.equal(Object.prototype.polluted, undefined);
});

test('sanitizeHeaders lida com entradas nulas, não-objetos e limita tamanho', () => {
  assert.deepEqual(sanitizeHeaders(null), {});
  assert.deepEqual(sanitizeHeaders('not object'), {});
  assert.deepEqual(sanitizeHeaders([]), {});

  const longValue = 'a'.repeat(5000);
  const clean = sanitizeHeaders({ 'X-Long': longValue });
  assert.equal(clean['X-Long'].length, 4096);
});

test('isPathWithin rejeita raízes vazias, em branco, relativas ou caminhos inválidos', () => {
  assert.equal(isPathWithin('/etc/passwd', ''), false);
  assert.equal(isPathWithin('/etc/passwd', '   '), false);
  assert.equal(isPathWithin('/etc/passwd', 'relative/dir'), false);
  assert.equal(isPathWithin('relative/file.txt', '/home/a'), false);
  assert.equal(isPathWithin('/etc/../passwd', '/etc'), false);
  assert.equal(isPathWithin('/etc/passwd', '/etc/../tmp'), false);
  assert.equal(isPathWithin(null, '/home/a'), false);
  assert.equal(isPathWithin('/home/a', null), false);
});

// ---------------------------------------------------------------------------
// validateAnalyzePayload
// ---------------------------------------------------------------------------

test('validateAnalyzePayload aceita payload válido', () => {
  const out = validateAnalyzePayload({
    url: 'https://example.com/playlist.m3u8',
    headers: { 'user-agent': 'test' },
    auth: { cookiesFile: 'c:/cookies.txt' },
  });
  assert.ok(out);
  assert.equal(out.url, 'https://example.com/playlist.m3u8');
  assert.equal(out.headers['user-agent'], 'test');
  assert.equal(out.auth.cookiesFile, 'c:/cookies.txt');
});

test('validateAnalyzePayload rejeita URL inválida e normaliza campos ausentes', () => {
  assert.equal(validateAnalyzePayload({ url: 'javascript:alert(1)' }), null);
  assert.equal(validateAnalyzePayload({}), null);
  assert.equal(validateAnalyzePayload(null), null);
  const out = validateAnalyzePayload({ url: 'https://example.com' });
  assert.deepEqual(out.headers, {});
  assert.deepEqual(out.auth, { cookiesFile: '', cookiesFromBrowser: '' });
});

// ---------------------------------------------------------------------------
// validateDownloadPayload
// ---------------------------------------------------------------------------

test('validateDownloadPayload aceita payload de download válido', () => {
  const out = validateDownloadPayload({
    taskId: 'tab-1',
    url: 'https://example.com/video.mp4',
    filename: 'meu video',
    outputDir: 'C:\\Users\\teste\\Downloads',
    qualityChoice: '2',
    overwriteAction: 'rename',
    forceCurl: true,
    turbo: true,
  });
  assert.ok(out);
  assert.equal(out.taskId, 'tab-1');
  assert.equal(out.filename, 'meu video');
  assert.equal(out.qualityChoice, '2');
  assert.equal(out.overwriteAction, 'rename');
  assert.equal(out.forceCurl, true);
  assert.equal(out.turbo, true);
});

test('validateDownloadPayload rejeita payload inválido', () => {
  assert.equal(validateDownloadPayload({}), null);
  assert.equal(validateDownloadPayload({ taskId: 'tab-1' }), null); // sem URL
  assert.equal(
    validateDownloadPayload({ taskId: 'tab-1', url: 'https://example.com', filename: '../x' }),
    null
  );
  assert.equal(
    validateDownloadPayload({ taskId: 'tab-1', url: 'file:///etc', filename: 'video' }),
    null
  );
  assert.equal(
    validateDownloadPayload({
      taskId: 'tab-1',
      url: 'https://example.com',
      filename: 'video',
      outputDir: 'C:\\Users\\..\\Windows',
    }),
    null
  );
  assert.equal(
    validateDownloadPayload({
      taskId: 'tab-1',
      url: 'https://example.com',
      filename: 'video',
      qualityChoice: 'abc',
    }),
    null
  );
});

test('app:open-external e clipboard:ignore-url lidam com payloads nulos/primitivos sem exceção', () => {
  // Simula a lógica de app:open-external
  const openExternal = (payload) => {
    const url = payload && typeof payload === 'object' && typeof payload.url === 'string' ? payload.url : '';
    if (!isSafeHttpUrl(url)) return { ok: false, error: 'URL inválida.' };
    return { ok: true };
  };

  // Simula a lógica de clipboard:ignore-url
  const addedCooldowns = [];
  const clipboardWatcher = {
    addCooldown: (url) => addedCooldowns.push(url),
  };
  const ignoreUrl = (payload) => {
    const url = payload && typeof payload === 'object' && typeof payload.url === 'string' ? payload.url : '';
    if (clipboardWatcher && url) {
      clipboardWatcher.addCooldown(url);
    }
    return { ok: true };
  };

  // Testes para app:open-external logic
  assert.deepEqual(openExternal(null), { ok: false, error: 'URL inválida.' });
  assert.deepEqual(openExternal(undefined), { ok: false, error: 'URL inválida.' });
  assert.deepEqual(openExternal('https://example.com'), { ok: false, error: 'URL inválida.' });
  assert.deepEqual(openExternal(123), { ok: false, error: 'URL inválida.' });
  assert.deepEqual(openExternal({ url: 'javascript:alert(1)' }), { ok: false, error: 'URL inválida.' });
  assert.deepEqual(openExternal({ url: 'https://example.com' }), { ok: true });

  // Testes para clipboard:ignore-url logic
  assert.deepEqual(ignoreUrl(null), { ok: true });
  assert.deepEqual(ignoreUrl(undefined), { ok: true });
  assert.deepEqual(ignoreUrl('https://example.com'), { ok: true });
  assert.deepEqual(ignoreUrl({ url: 'https://example.com/video.mp4' }), { ok: true });
  assert.deepEqual(addedCooldowns, ['https://example.com/video.mp4']);
});

test('validação IPC de fila e download rejeita protocolo inseguro, path traversal em outputDir e cookiesFile', () => {
  // Rejeita protocolo inseguro (file://)
  assert.equal(validateQueueEnqueuePayload({ url: 'file:///etc/passwd' }), null);
  assert.equal(validateDownloadPayload({ taskId: 'tab-1', url: 'file:///etc/passwd', filename: 'v' }), null);

  // Rejeita path traversal em outputDir
  assert.equal(validateQueueEnqueuePayload({ url: 'https://example.com/v.mp4', outputDir: '/etc/../tmp' }), null);
  assert.equal(validateDownloadPayload({ taskId: 'tab-1', url: 'https://example.com/v.mp4', filename: 'v', outputDir: 'C:\\Users\\..\\Windows' }), null);

  // Rejeita path traversal em cookiesFile
  assert.equal(validateQueueEnqueuePayload({ url: 'https://example.com/v.mp4', cookiesFile: '../../cookies.txt' }), null);
  assert.equal(validateDownloadPayload({ taskId: 'tab-1', url: 'https://example.com/v.mp4', filename: 'v', cookiesFile: '../cookies.txt' }), null);

  // Aceita valores seguros
  const qOut = validateQueueEnqueuePayload({
    url: 'https://example.com/v.mp4',
    outputDir: '/tmp',
    cookiesFile: '/tmp/cookies.txt',
  });
  assert.ok(qOut);
  assert.equal(qOut.url, 'https://example.com/v.mp4');
  assert.equal(qOut.outputDir, '/tmp');
  assert.equal(qOut.cookiesFile, '/tmp/cookies.txt');
});

// ---------------------------------------------------------------------------
// validatePreviewFilePathPayload
// ---------------------------------------------------------------------------

test('validatePreviewFilePathPayload aceita arquivos válidos no diretório de preview', () => {
  const tempDir = '/tmp';
  const validPosix = { filePath: '/tmp/streamgrab-preview/preview-123.mp4' };
  assert.deepEqual(validatePreviewFilePathPayload(validPosix, tempDir), validPosix);

  const winTemp = 'C:\\Users\\teste\\AppData\\Local\\Temp';
  const validWin = { filePath: 'C:\\Users\\teste\\AppData\\Local\\Temp\\streamgrab-preview\\preview-456.mp4' };
  assert.deepEqual(validatePreviewFilePathPayload(validWin, winTemp), validWin);
});

test('validatePreviewFilePathPayload rejeita caminhos fora do diretório de preview ou com traversal', () => {
  const tempDir = '/tmp';
  assert.equal(validatePreviewFilePathPayload({ filePath: '/etc/passwd' }, tempDir), null);
  assert.equal(validatePreviewFilePathPayload({ filePath: '/tmp/streamgrab-preview/../secret.txt' }, tempDir), null);
  assert.equal(validatePreviewFilePathPayload({ filePath: 'relative/preview.mp4' }, tempDir), null);
  assert.equal(validatePreviewFilePathPayload({ filePath: '' }, tempDir), null);
  assert.equal(validatePreviewFilePathPayload({}, tempDir), null);
  assert.equal(validatePreviewFilePathPayload(null, tempDir), null);
  assert.equal(validatePreviewFilePathPayload({ filePath: '/tmp/streamgrab-preview/p.mp4' }, ''), null);
});

// ---------------------------------------------------------------------------
// XSS Safety in Video Tabs rendering
// ---------------------------------------------------------------------------

test('renderQualities em video-tabs trata propriedades de formato com HTML/JS como texto puro', async () => {
  const elementsCreated = [];
  const elementMap = new Map();
  class FakeElement {
    constructor(tag) {
      this.tagName = tag;
      this.children = [];
      this.classList = {
        add() {},
        remove() {},
        toggle() {},
      };
      this.listeners = {};
      this.textContent = '';
      this.fields = {};
      this.style = {};
      this.value = '';
      elementsCreated.push(this);
    }
    addEventListener(event, fn) {
      this.listeners[event] = fn;
    }
    async click() {
      if (this.listeners['click']) await this.listeners['click']();
    }
    cloneNode() {
      const copy = new FakeElement(this.tagName);
      return copy;
    }
    append(...nodes) {
      this.children.push(...nodes);
    }
    appendChild(node) {
      this.children.push(node);
    }
    querySelector(sel) {
      if (!elementMap.has(sel)) elementMap.set(sel, new FakeElement('div'));
      return elementMap.get(sel);
    }
    querySelectorAll() {
      return [];
    }
  }

  globalThis.document = {
    createElement(tag) {
      return new FakeElement(tag);
    },
  };
  globalThis.window = {
    api: {
      analyzePlaylist: async () => ({
        kind: 'master',
        variants: [
          {
            uri: 'https://example.com/stream.m3u8',
            resolution: '<img src=x onerror=alert(1)>',
            codecs: '<script>alert(1)</script>',
            height: 1080,
            bandwidth: 5000000,
          },
        ],
      }),
    },
  };

  try {
    const { createVideoTabsController } = await import('../../electron/renderer/video-tabs.js');

    const mockTabPanel = new FakeElement('div');

    const controller = createVideoTabsController({
      appState: {
        counter: 1,
        tabs: new Map(),
        activeOutputs: new Map(),
        defaultOutputDir: '',
      },
      dom: {
        tabTemplate: { content: { firstElementChild: mockTabPanel } },
        tabBar: new FakeElement('div'),
        tabPanels: new FakeElement('div'),
      },
    });

    controller.addTab();
    assert.ok(controller);

    const urlInput = elementMap.get('[data-field="url"]');
    if (urlInput) urlInput.value = 'https://example.com/master.m3u8';

    const analyzeBtn = elementMap.get('[data-action="analyze"]');
    if (analyzeBtn) await analyzeBtn.click();

    // Verify elements created during rendering assign textContent safely
    const strongs = elementsCreated.filter((e) => e.tagName === 'strong');
    assert.ok(strongs.some((s) => s.textContent === '<img src=x onerror=alert(1)>'));

    const smalls = elementsCreated.filter((e) => e.tagName === 'small');
    assert.ok(smalls.some((s) => s.textContent === '<script>alert(1)</script>'));
  } finally {
    delete globalThis.document;
    delete globalThis.window;
  }
});

test('validação IPC de audio/subtitle sanitiza strings e impõe limites', () => {
  const longLang = 'a'.repeat(50);
  const qOut = validateQueueEnqueuePayload({
    url: 'https://example.com/v.mp4',
    audioLanguage: `  ${longLang}  `,
    allAudio: true,
    subtitleLanguages: [`  ${longLang}  `, 123, '', 'pt-BR'],
    embedSubs: true,
  });
  assert.ok(qOut);
  assert.equal(qOut.audioLanguage, 'a'.repeat(32));
  assert.equal(qOut.allAudio, true);
  assert.deepEqual(qOut.subtitleLanguages, ['a'.repeat(32), 'pt-BR']);
  assert.equal(qOut.embedSubs, true);

  const dOut = validateDownloadPayload({
    taskId: 'tab-1',
    url: 'https://example.com/v.mp4',
    filename: 'v',
    audioLanguage: '  en-US  ',
    subtitleLanguages: ['en', 'es'],
  });
  assert.ok(dOut);
  assert.equal(dOut.audioLanguage, 'en-US');
  assert.deepEqual(dOut.subtitleLanguages, ['en', 'es']);
});

test('validateDownloadPayload normaliza defaults e força booleans', () => {
  const out = validateDownloadPayload({
    taskId: 'tab-2',
    url: 'https://example.com/v.m3u8',
    filename: 'video',
  });
  assert.ok(out);
  assert.equal(out.outputDir, '');
  assert.equal(out.qualityChoice, '');
  assert.equal(out.overwriteAction, 'overwrite');
  assert.equal(out.forceCurl, false);
  assert.equal(out.turbo, false);
  assert.equal(out.cookiesFile, '');
  assert.equal(out.cookiesFromBrowser, '');
});

// ---------------------------------------------------------------------------
// validateCancelPayload / validateRevealPayload
// ---------------------------------------------------------------------------

test('validateCancelPayload valida taskId', () => {
  assert.deepEqual(validateCancelPayload({ taskId: 'tab-1' }), { taskId: 'tab-1' });
  assert.equal(validateCancelPayload({ taskId: 'x; rm' }), null);
  assert.equal(validateCancelPayload({}), null);
});

test('validateRevealPayload restringe abertura a raízes permitidas', () => {
  const roots = ['C:\\Users\\teste\\Downloads', '/home/user/Downloads'];
  assert.deepEqual(validateRevealPayload({ filePath: 'C:\\Users\\teste\\Downloads\\v.mp4' }, roots), {
    filePath: 'C:\\Users\\teste\\Downloads\\v.mp4',
  });
  assert.deepEqual(validateRevealPayload({ filePath: '/home/user/Downloads/v.mp4' }, roots), {
    filePath: '/home/user/Downloads/v.mp4',
  });
  assert.equal(validateRevealPayload({ filePath: 'C:\\Windows\\system32\\x.dll' }, roots), null);
  assert.equal(validateRevealPayload({ filePath: 'C:\\Users\\..\\etc' }, roots), null);
  assert.equal(validateRevealPayload({ filePath: '/home/user/project/src/index.js' }, roots), null);
  assert.equal(validateRevealPayload({}, roots), null);
  assert.equal(validateRevealPayload({ filePath: 'relative.mp4' }, roots), null);

  // Suporte a coleções Set e falha segura com raízes vazias ou nulas
  const setRoots = new Set(roots);
  assert.deepEqual(validateRevealPayload({ filePath: '/home/user/Downloads/v.mp4' }, setRoots), {
    filePath: '/home/user/Downloads/v.mp4',
  });
  assert.equal(validateRevealPayload({ filePath: '/home/user/Downloads/v.mp4' }, []), null);
  assert.equal(validateRevealPayload({ filePath: '/home/user/Downloads/v.mp4' }, new Set()), null);
  assert.equal(validateRevealPayload({ filePath: '/home/user/Downloads/v.mp4' }, null), null);
  assert.equal(validateRevealPayload({ filePath: '/home/user/Downloads/v.mp4' }, undefined), null);
});

test('validatePreviewFilePathPayload valida caminho de preview e restringe ao previewDir', () => {
  const previewDir = '/tmp/app/streamgrab-preview';
  assert.deepEqual(
    validatePreviewFilePathPayload({ filePath: '/tmp/app/streamgrab-preview/preview-123.mp4' }, previewDir),
    { filePath: '/tmp/app/streamgrab-preview/preview-123.mp4' }
  );
  assert.equal(validatePreviewFilePathPayload({ filePath: '/etc/passwd' }, previewDir), null);
  assert.equal(validatePreviewFilePathPayload({ filePath: '/tmp/app/streamgrab-preview/../passwd' }, previewDir), null);
  assert.equal(validatePreviewFilePathPayload({ filePath: 'relative-preview.mp4' }, previewDir), null);
  assert.equal(validatePreviewFilePathPayload({}, previewDir), null);
  assert.equal(validatePreviewFilePathPayload({ filePath: '/tmp/app/streamgrab-preview/p.mp4' }, ''), null);
});

test('validateDiskSpacePayload valida caminho e restringe a raizes permitidas', () => {
  const roots = ['C:\\Users\\teste\\Downloads', '/home/user/Downloads'];
  assert.deepEqual(validateDiskSpacePayload({}, roots), { dir: null });
  assert.deepEqual(
    validateDiskSpacePayload({ dir: 'C:\\Users\\teste\\Downloads' }, roots),
    { dir: 'C:\\Users\\teste\\Downloads' }
  );
  assert.deepEqual(
    validateDiskSpacePayload({ dir: '/home/user/Downloads/subfolder' }, roots),
    { dir: '/home/user/Downloads/subfolder' }
  );
  assert.equal(validateDiskSpacePayload({ dir: 'C:\\Windows\\System32' }, roots), null);
  assert.equal(validateDiskSpacePayload({ dir: 'C:\\Users\\teste\\..\\evil' }, roots), null);
  assert.equal(validateDiskSpacePayload({ dir: 'relative-dir' }, roots), null);
});

test('validateExportLogsPayload valida caminho e restringe a raizes permitidas', () => {
  const roots = ['C:\\Users\\teste\\AppData\\Roaming\\StreamGrab', '/home/user/.config/StreamGrab'];
  assert.deepEqual(validateExportLogsPayload({}, roots), { path: null });
  assert.deepEqual(
    validateExportLogsPayload({ path: 'C:\\Users\\teste\\AppData\\Roaming\\StreamGrab\\logs.txt' }, roots),
    { path: 'C:\\Users\\teste\\AppData\\Roaming\\StreamGrab\\logs.txt' }
  );
  assert.equal(validateExportLogsPayload({ path: 'C:\\Windows\\System32\\malicious.txt' }, roots), null);
  assert.equal(validateExportLogsPayload({ path: 'C:\\Users\\teste\\..\\evil.txt' }, roots), null);
  assert.equal(validateExportLogsPayload({ path: 'relative-log.txt' }, roots), null);

  // Suporte a coleções Set e falha segura com raízes vazias ou nulas
  const setRoots = new Set(roots);
  assert.deepEqual(
    validateExportLogsPayload({ path: '/home/user/.config/StreamGrab/logs.txt' }, setRoots),
    { path: '/home/user/.config/StreamGrab/logs.txt' }
  );
  assert.equal(validateExportLogsPayload({ path: '/home/user/.config/StreamGrab/logs.txt' }, []), null);
  assert.equal(validateExportLogsPayload({ path: '/home/user/.config/StreamGrab/logs.txt' }, new Set()), null);
  assert.equal(validateExportLogsPayload({ path: '/home/user/.config/StreamGrab/logs.txt' }, null), null);
  assert.equal(validateExportLogsPayload({ path: '/home/user/.config/StreamGrab/logs.txt' }, undefined), null);
});

test('validateDiskSpacePayload valida diretório e restringe a raízes permitidas', () => {
  const roots = ['C:\\Users\\teste\\Downloads', '/home/user/Downloads'];
  assert.deepEqual(validateDiskSpacePayload({}, roots), { dir: null });
  assert.deepEqual(
    validateDiskSpacePayload({ dir: 'C:\\Users\\teste\\Downloads' }, roots),
    { dir: 'C:\\Users\\teste\\Downloads' }
  );
  assert.deepEqual(
    validateDiskSpacePayload({ dir: '/home/user/Downloads' }, roots),
    { dir: '/home/user/Downloads' }
  );
  assert.equal(validateDiskSpacePayload({ dir: 'C:\\Windows\\System32' }, roots), null);
  assert.equal(validateDiskSpacePayload({ dir: 'C:\\Users\\teste\\..\\Windows' }, roots), null);
  assert.equal(validateDiskSpacePayload({ dir: 'relative/dir' }, roots), null);

  // Suporte a coleções Set e falha segura com raízes vazias ou nulas
  const setRoots = new Set(roots);
  assert.deepEqual(
    validateDiskSpacePayload({ dir: '/home/user/Downloads' }, setRoots),
    { dir: '/home/user/Downloads' }
  );
  assert.equal(validateDiskSpacePayload({ dir: '/home/user/Downloads' }, []), null);
  assert.equal(validateDiskSpacePayload({ dir: '/home/user/Downloads' }, new Set()), null);
  assert.equal(validateDiskSpacePayload({ dir: '/home/user/Downloads' }, null), null);
  assert.equal(validateDiskSpacePayload({ dir: '/home/user/Downloads' }, undefined), null);
});

test('validatePreviewFilePathPayload valida e restringe caminho ao diretório de preview', () => {
  const previewDirPOSIX = '/tmp/streamgrab-preview';
  const previewDirWin = 'C:\\Users\\teste\\AppData\\Local\\Temp\\streamgrab-preview';

  assert.deepEqual(
    validatePreviewFilePathPayload({ filePath: '/tmp/streamgrab-preview/preview-123.mp4' }, previewDirPOSIX),
    { filePath: '/tmp/streamgrab-preview/preview-123.mp4' }
  );
  assert.deepEqual(
    validatePreviewFilePathPayload({ filePath: 'C:\\Users\\teste\\AppData\\Local\\Temp\\streamgrab-preview\\preview-123.mp4' }, previewDirWin),
    { filePath: 'C:\\Users\\teste\\AppData\\Local\\Temp\\streamgrab-preview\\preview-123.mp4' }
  );

  // Path traversal attempts
  assert.equal(validatePreviewFilePathPayload({ filePath: '/etc/passwd' }, previewDirPOSIX), null);
  assert.equal(validatePreviewFilePathPayload({ filePath: '/tmp/streamgrab-preview/../passwd' }, previewDirPOSIX), null);
  assert.equal(validatePreviewFilePathPayload({ filePath: 'C:\\Windows\\System32\\cmd.exe' }, previewDirWin), null);
  assert.equal(validatePreviewFilePathPayload({ filePath: 'relative/preview.mp4' }, previewDirPOSIX), null);

  // Edge cases
  assert.equal(validatePreviewFilePathPayload({}, previewDirPOSIX), null);
  assert.equal(validatePreviewFilePathPayload(null, previewDirPOSIX), null);
  assert.equal(validatePreviewFilePathPayload({ filePath: '/tmp/streamgrab-preview/file.mp4' }, ''), null);
  assert.equal(validatePreviewFilePathPayload({ filePath: '/tmp/streamgrab-preview/file.mp4' }, null), null);
});

test('registerRevealRoot só aceita caminhos absolutos seguros e sem traversal', () => {
  const roots = new Set();
  assert.equal(registerRevealRoot('C:\\Users\\teste\\Downloads', roots), true);
  assert.equal(roots.has('C:\\Users\\teste\\Downloads'), true);

  assert.equal(registerRevealRoot('/home/user/Downloads', roots), true);
  assert.equal(roots.has('/home/user/Downloads'), true);

  assert.equal(registerRevealRoot('C:\\Users\\teste\\..\\Windows', roots), false);
  assert.equal(registerRevealRoot('/home/user/../etc', roots), false);
  assert.equal(registerRevealRoot('relative/path', roots), false);
  assert.equal(registerRevealRoot('', roots), false);
  assert.equal(registerRevealRoot(null, roots), false);
  assert.equal(registerRevealRoot('C:\\Downloads', null), false);
});

// ---------------------------------------------------------------------------
// P11 — novos validadores (fila / histórico / configurações)
// ---------------------------------------------------------------------------

test('isValidJobId aceita ids de job e rejeita payloads perigosos', () => {
  assert.equal(isValidJobId('job-1'), true);
  assert.equal(isValidJobId('job_abc-123'), true);
  assert.equal(isValidJobId('a'.repeat(64)), true);
  assert.equal(isValidJobId(''), false);
  assert.equal(isValidJobId('job 1'), false);
  assert.equal(isValidJobId('job-1; rm -rf /'), false);
  assert.equal(isValidJobId('a'.repeat(65)), false);
  assert.equal(isValidJobId('../job'), false);
  assert.equal(isValidJobId(null), false);
  assert.equal(isValidJobId(42), false);
});

test('validateJobIdPayload valida { jobId }', () => {
  assert.deepEqual(validateJobIdPayload({ jobId: 'job-7' }), { jobId: 'job-7' });
  assert.equal(validateJobIdPayload({ jobId: 'x; rm' }), null);
  assert.equal(validateJobIdPayload({}), null);
  assert.equal(validateJobIdPayload(null), null);
});

test('validateHistoryIdPayload valida { id }', () => {
  assert.deepEqual(validateHistoryIdPayload({ id: 'hist-3' }), { id: 'hist-3' });
  assert.equal(validateHistoryIdPayload({ id: '../x' }), null);
  assert.equal(validateHistoryIdPayload({}), null);
});

test('validateHistoryExportPayload aceita payload valido com caminho absoluto seguro nas raizes permitidas', () => {
  const roots = ['C:\\Users\\teste\\Downloads', '/home/user/Downloads'];
  const out = validateHistoryExportPayload(
    {
      format: 'csv',
      filePath: 'C:\\Users\\teste\\Downloads\\export.csv',
      entries: [{ id: '1', title: 'Video', size: 100 }],
    },
    roots
  );
  assert.ok(out);
  assert.equal(out.format, 'csv');
  assert.equal(out.filePath, 'C:\\Users\\teste\\Downloads\\export.csv');
  assert.equal(out.entries.length, 1);
  assert.equal(out.entries[0].id, '1');
  assert.equal(out.entries[0].title, 'Video');
  assert.equal(out.entries[0].size, 100);
});

test('validateHistoryExportPayload rejeita caminhos relativos, path traversal e fora das raizes permitidas', () => {
  const roots = ['C:\\Users\\teste\\Downloads', '/home/user/Downloads'];
  assert.equal(validateHistoryExportPayload({ filePath: 'relative/export.json' }, roots), null);
  assert.equal(validateHistoryExportPayload({ filePath: '../evil.json' }, roots), null);
  assert.equal(validateHistoryExportPayload({ filePath: 'C:\\Users\\..\\evil.json' }, roots), null);
  assert.equal(validateHistoryExportPayload({ filePath: '/etc/../evil.json' }, roots), null);
  assert.equal(validateHistoryExportPayload({ filePath: 'C:\\Windows\\System32\\export.csv' }, roots), null);
  assert.equal(validateHistoryExportPayload({ filePath: '/etc/passwd' }, roots), null);
});

test('validateHistoryExportPayload restringe filePath a allowedRoots quando especificados', () => {
  const allowedRoots = ['C:\\Users\\teste\\Downloads', '/home/user/Downloads'];

  const validPosix = validateHistoryExportPayload(
    { filePath: '/home/user/Downloads/export.json', format: 'json' },
    allowedRoots
  );
  assert.ok(validPosix);
  assert.equal(validPosix.filePath, '/home/user/Downloads/export.json');

  const validWin = validateHistoryExportPayload(
    { filePath: 'C:\\Users\\teste\\Downloads\\export.csv', format: 'csv' },
    allowedRoots
  );
  assert.ok(validWin);
  assert.equal(validWin.filePath, 'C:\\Users\\teste\\Downloads\\export.csv');

  assert.equal(
    validateHistoryExportPayload({ filePath: 'C:\\Windows\\System32\\cmd.exe' }, allowedRoots),
    null
  );
  assert.equal(
    validateHistoryExportPayload({ filePath: '/etc/passwd' }, allowedRoots),
    null
  );

  // Rejeita qualquer filePath customizado quando allowedRoots for vazio
  assert.equal(
    validateHistoryExportPayload({ filePath: '/home/user/Downloads/export.json' }, []),
    null
  );

  // Aceita allowedRoots passado como Set
  const setRoots = new Set(['/home/user/Downloads']);
  const validSet = validateHistoryExportPayload(
    { filePath: '/home/user/Downloads/export.json', format: 'json' },
    setRoots
  );
  assert.ok(validSet);
  assert.equal(validSet.filePath, '/home/user/Downloads/export.json');
});

test('validateHistoryExportPayload sanitiza arrays de entries e trata payload nulo/invalido', () => {
  assert.equal(validateHistoryExportPayload(null), null);
  assert.equal(validateHistoryExportPayload('not object'), null);
  assert.equal(validateHistoryExportPayload([]), null);

  const out = validateHistoryExportPayload({
    entries: [
      { id: '1', title: 'Ok', size: 'invalid' },
      null,
      'string entry',
      { id: '2', title: 'a'.repeat(600), durationMs: 5000 },
    ],
  });
  assert.ok(out);
  assert.equal(out.format, 'json');
  assert.equal(out.filePath, '');
  assert.equal(out.entries.length, 2);
  assert.equal(out.entries[0].size, 0);
  assert.equal(out.entries[1].title.length, 500);
  assert.equal(out.entries[1].durationMs, 5000);
});

test('validateQueueEnqueuePayload aceita payload de fila válido (filename opcional)', () => {
  const out = validateQueueEnqueuePayload({
    url: 'https://example.com/video.mp4',
    filename: 'meu video',
    outputDir: 'C:\\Users\\teste\\Downloads',
    selectedUrl: 'https://example.com/video.mp4',
    title: 'Meu video',
    turbo: true,
    qualityChoice: '2',
  });
  assert.ok(out);
  assert.equal(out.url, 'https://example.com/video.mp4');
  assert.equal(out.filename, 'meu video');
  assert.equal(out.selectedUrl, 'https://example.com/video.mp4');
  assert.equal(out.title, 'Meu video');
  assert.equal(out.turbo, true);
  assert.equal(out.qualityChoice, '2');
});

test('validateQueueEnqueuePayload aceita selectedUrl interna do yt-dlp', () => {
  const out = validateQueueEnqueuePayload({
    url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    selectedUrl: 'ytdlp-format:137',
    title: 'Video',
  });
  assert.ok(out);
  assert.equal(out.selectedUrl, 'ytdlp-format:137');
});

test('validateBatchEnqueuePayload aceita payload de lote valido e sanitiza opcoes', () => {
  const out = validateBatchEnqueuePayload({
    urls: ['https://example.com/v1.mp4', 'invalid-url', 'https://example.com/v2.mp4'],
    outputDir: 'C:\\Users\\teste\\Downloads',
    turbo: true,
    allAudio: true,
    subtitleLanguages: ['  en  ', 'es', 123],
    embedSubs: true,
  });
  assert.ok(out);
  assert.deepEqual(out.urls, ['https://example.com/v1.mp4', 'https://example.com/v2.mp4']);
  assert.equal(out.outputDir, 'C:\\Users\\teste\\Downloads');
  assert.equal(out.turbo, true);
  assert.equal(out.allAudio, true);
  assert.deepEqual(out.subtitleLanguages, ['en', 'es']);
  assert.equal(out.embedSubs, true);
});

test('validateBatchEnqueuePayload sanitiza nomes por arquivo (alinhados às URLs)', () => {
  const out = validateBatchEnqueuePayload({
    urls: ['https://example.com/1', 'invalid-url', 'https://example.com/3'],
    names: ['Aula 01', 'ignorado', 'A/B:C*D?'],
  });
  assert.deepEqual(out.urls, ['https://example.com/1', 'https://example.com/3']);
  assert.deepEqual(out.names, ['Aula 01', ''], 'nome com separadores é descartado');

  const semNomes = validateBatchEnqueuePayload({ urls: ['https://example.com/1'] });
  assert.deepEqual(semNomes.names, ['']);

  const perigoso = validateBatchEnqueuePayload({
    urls: ['https://example.com/1'],
    names: ['../../etc/passwd'],
  });
  assert.equal(perigoso.names[0], '', 'nome com traversal não passa');
});

test('validateBatchEnqueuePayload rejeita payloads sem URLs validas ou com outputDir perigoso', () => {
  assert.equal(validateBatchEnqueuePayload(null), null);
  assert.equal(validateBatchEnqueuePayload({}), null);
  assert.equal(validateBatchEnqueuePayload({ urls: ['javascript:alert(1)', 'file:///etc/passwd'] }), null);
  assert.equal(
    validateBatchEnqueuePayload({
      urls: ['https://example.com/v1.mp4'],
      outputDir: 'C:\\Users\\..\\Windows',
    }),
    null
  );
  assert.equal(
    validateBatchEnqueuePayload({
      urls: ['https://example.com/v1.mp4'],
      outputDir: 'relative/dir',
    }),
    null
  );
});

test('validateQueueEnqueuePayload normaliza campos opcionais e valida segurança', () => {
  // filename opcional agora (o engine usa meta.filename OU o título da análise)
  const out = validateQueueEnqueuePayload({ url: 'https://example.com/v.mp4' });
  assert.ok(out);
  assert.equal(out.filename, '');
  assert.equal(out.outputDir, '');
  assert.equal(out.selectedUrl, '');
  assert.equal(out.title, '');
  assert.equal(out.turbo, false);

  assert.equal(validateQueueEnqueuePayload({}), null);
  assert.equal(validateQueueEnqueuePayload({ url: 'file:///etc' }), null);
  assert.equal(
    validateQueueEnqueuePayload({ url: 'https://example.com', selectedUrl: 'javascript:alert(1)' }),
    null
  );
  assert.equal(
    validateQueueEnqueuePayload({ url: 'https://example.com', outputDir: 'C:\\Users\\..\\Windows' }),
    null
  );
  // filename perigoso NAO rejeita: sanitiza para '' (campo é opcional)
  const traversal = validateQueueEnqueuePayload({ url: 'https://example.com', filename: '../x' });
  assert.ok(traversal);
  assert.equal(traversal.filename, '');
  assert.equal(
    validateQueueEnqueuePayload({ url: 'https://example.com', qualityChoice: 'abc' }),
    null
  );
});

test('validateDownloadPayload agora aceita selectedUrl e title', () => {
  const out = validateDownloadPayload({
    taskId: 'tab-1',
    url: 'https://example.com/v.m3u8',
    filename: 'video',
    selectedUrl: 'https://example.com/variante.m3u8',
    title: '  Título longo  ',
  });
  assert.ok(out);
  assert.equal(out.selectedUrl, 'https://example.com/variante.m3u8');
  assert.equal(out.title, 'Título longo');
  // selectedUrl perigosa invalida o payload
  assert.equal(
    validateDownloadPayload({
      taskId: 'tab-1',
      url: 'https://example.com/v.m3u8',
      filename: 'video',
      selectedUrl: 'file:///etc/passwd',
    }),
    null
  );
});

test('validateDownloadPayload aceita selectedUrl interna do yt-dlp', () => {
  const out = validateDownloadPayload({
    taskId: 'tab-1',
    url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    filename: 'video',
    selectedUrl: 'ytdlp-format:137',
  });
  assert.ok(out);
  assert.equal(out.selectedUrl, 'ytdlp-format:137');
});

test('validateSettingsPayload aceita somente chaves conhecidas e valida defaultDir', () => {
  const out = validateSettingsPayload({
    maxConcurrentDownloads: 5,
    defaultDir: 'C:\\Users\\teste\\Downloads',
    turbo: true,
    historyRetentionDays: 30,
    chaveEstranha: 'x',
  });
  assert.ok(out);
  assert.equal(out.maxConcurrentDownloads, 5);
  assert.equal(out.defaultDir, 'C:\\Users\\teste\\Downloads');
  assert.equal(out.turbo, true);
  assert.equal(out.historyRetentionDays, 30);
  assert.equal(out.chaveEstranha, undefined);
});

test('validateSettingsPayload aceita tutorialCompleted (tour roda uma unica vez)', () => {
  assert.deepEqual(validateSettingsPayload({ tutorialCompleted: true }), { tutorialCompleted: true });
  assert.deepEqual(validateSettingsPayload({ tutorialCompleted: false }), { tutorialCompleted: false });
  assert.equal(validateSettingsPayload({ tutorialCompleted: 'sim' }), null);
  assert.equal(validateSettingsPayload({ tutorialCompleted: 1 }), null);
});

test('validateSettingsPayload aceita clipboardWatch como boolean (toggle do watcher)', () => {
  assert.deepEqual(validateSettingsPayload({ clipboardWatch: false }), { clipboardWatch: false });
  assert.deepEqual(validateSettingsPayload({ clipboardWatch: true }), { clipboardWatch: true });
  assert.equal(validateSettingsPayload({ clipboardWatch: 'nao' }), null);
});

test('validateSettingsPayload aceita audioExtract (off/m4a/mp3)', () => {
  assert.deepEqual(validateSettingsPayload({ audioExtract: 'm4a' }), { audioExtract: 'm4a' });
  assert.deepEqual(validateSettingsPayload({ audioExtract: 'MP3' }), { audioExtract: 'mp3' });
  assert.deepEqual(validateSettingsPayload({ audioExtract: 'off' }), { audioExtract: 'off' });
  assert.equal(validateSettingsPayload({ audioExtract: 'flac' }), null);
  assert.equal(validateSettingsPayload({ audioExtract: true }), null);
});

test('validateSettingsPayload rejeita payloads inválidos', () => {
  assert.equal(validateSettingsPayload(null), null);
  assert.equal(validateSettingsPayload('x'), null);
  assert.equal(validateSettingsPayload([]), null);
  assert.equal(validateSettingsPayload({ defaultDir: 'C:\\Users\\..\\Windows' }), null);
  assert.equal(validateSettingsPayload({ defaultDir: 'relative' }), null);
  // Fora da faixa: a chave é ignorada (não entra), sem rejeitar o payload.
  assert.deepEqual(validateSettingsPayload({ maxConcurrentDownloads: -5 }), {});
  assert.deepEqual(validateSettingsPayload({ maxConcurrentDownloads: 0 }), {});
  assert.deepEqual(validateSettingsPayload({ maxConcurrentDownloads: 100 }), {});
  assert.deepEqual(validateSettingsPayload({ maxConcurrentDownloads: 3.5 }), {});
  assert.deepEqual(validateSettingsPayload({ historyRetentionDays: -1 }), {});
  assert.deepEqual(validateSettingsPayload({ historyRetentionDays: 999999 }), {});
  assert.deepEqual(validateSettingsPayload({ turboChunks: 0 }), {});
  assert.deepEqual(validateSettingsPayload({ turboChunks: 128 }), {});
  assert.equal(validateSettingsPayload({ turbo: 12345 }), null);
  assert.equal(validateSettingsPayload({ smartTurbo: 'invalid' }), null);
  // payload vazio é válido (nada a atualizar)
  assert.deepEqual(validateSettingsPayload({}), {});
});

// ---------------------------------------------------------------------------
// isValidBrowserSpec & validação de cookiesFile / cookiesFromBrowser
// ---------------------------------------------------------------------------

test('isValidBrowserSpec aceita navegadores e perfis válidos', () => {
  assert.equal(isValidBrowserSpec('chrome'), true);
  assert.equal(isValidBrowserSpec('firefox:default'), true);
  assert.equal(isValidBrowserSpec('edge:profile1:keyring'), true);
  assert.equal(isValidBrowserSpec('brave'), true);
});

test('isValidBrowserSpec rejeita caracteres inválidos, espaços ou tamanho excessivo', () => {
  assert.equal(isValidBrowserSpec('chrome; rm -rf /'), false);
  assert.equal(isValidBrowserSpec('chrome --exec calc'), false);
  assert.equal(isValidBrowserSpec('chrome\n'), false);
  assert.equal(isValidBrowserSpec('a'.repeat(65)), false);
  assert.equal(isValidBrowserSpec(''), false);
  assert.equal(isValidBrowserSpec(null), false);
});

test('validação IPC de cookiesFile rejeita caminhos relativos ou com traversal', () => {
  // Analyze
  assert.equal(
    validateAnalyzePayload({ url: 'https://example.com', auth: { cookiesFile: '../cookies.txt' } }),
    null
  );
  assert.equal(
    validateAnalyzePayload({ url: 'https://example.com', auth: { cookiesFile: 'C:\\Users\\..\\secret.txt' } }),
    null
  );
  // Download
  assert.equal(
    validateDownloadPayload({ taskId: 'tab-1', url: 'https://example.com', filename: 'v', cookiesFile: 'relative.txt' }),
    null
  );
  // Queue Enqueue
  assert.equal(
    validateQueueEnqueuePayload({ url: 'https://example.com', cookiesFile: '../../etc/passwd' }),
    null
  );
});

test('validação IPC de cookiesFromBrowser rejeita especificações inválidas', () => {
  assert.equal(
    validateAnalyzePayload({ url: 'https://example.com', auth: { cookiesFromBrowser: 'chrome; malicious' } }),
    null
  );
  assert.equal(
    validateDownloadPayload({ taskId: 'tab-1', url: 'https://example.com', filename: 'v', cookiesFromBrowser: 'browser with spaces' }),
    null
  );
  assert.equal(
    validateQueueEnqueuePayload({ url: 'https://example.com', cookiesFromBrowser: 'chrome; malicious' }),
    null
  );
});
