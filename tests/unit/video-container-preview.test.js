import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolvePreferredExtension, resolveDesiredFilename } from '../../electron/renderer/shared/filename.js';

function fakeState({ container = 'mp4', media = null, url = '', selectedQuality = '' } = {}) {
  return {
    videoContainer: container,
    media,
    sourceUrl: '',
    selectedQuality,
    fields: {
      url: { value: url },
      filename: { value: '' },
    },
  };
}

test('preferencia mkv muda a extensao da previa', () => {
  const state = fakeState({ container: 'mkv', url: 'https://exemplo.com/video.m3u8' });
  assert.equal(resolvePreferredExtension(state), '.mkv');
  assert.equal(resolveDesiredFilename(state), 'video.mkv');
});

test('preferencia mp4 mantem .mp4', () => {
  const state = fakeState({ container: 'mp4', url: 'https://exemplo.com/video.m3u8' });
  assert.equal(resolvePreferredExtension(state), '.mp4');
});

test('youtube/social continuam sempre .mp4 (mux do yt-dlp)', () => {
  const state = fakeState({
    container: 'mkv',
    media: { sourceType: 'youtube' },
    url: 'https://youtube.com/watch?v=abc',
  });
  assert.equal(resolvePreferredExtension(state), '.mp4');
});

test('sem preferencia no estado, mantem o fallback historico .mp4', () => {
  const state = fakeState({ container: undefined, url: 'https://exemplo.com/video.webm' });
  assert.equal(resolvePreferredExtension(state), '.mp4');
});

test('container invalido no estado e ignorado (fallback: extensao da URL)', () => {
  const state = fakeState({ container: 'exe', url: 'https://exemplo.com/video.m3u8' });
  assert.equal(resolvePreferredExtension(state), '.m3u8');
});
