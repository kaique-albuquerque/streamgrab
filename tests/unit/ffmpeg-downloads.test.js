import { test } from 'node:test';
import assert from 'node:assert/strict';

import { getMacFfmpegUrl, getWindowsFfmpegSources } from '../../scripts/ffmpeg-downloads.mjs';

test('getMacFfmpegUrl selects the static binary for each supported macOS architecture', () => {
  assert.equal(
    getMacFfmpegUrl('arm64'),
    'https://github.com/eugeneware/ffmpeg-static/releases/download/b6.1.1/ffmpeg-darwin-arm64'
  );
  assert.equal(
    getMacFfmpegUrl('x64'),
    'https://github.com/eugeneware/ffmpeg-static/releases/download/b6.1.1/ffmpeg-darwin-x64'
  );
});

test('getMacFfmpegUrl rejects unsupported macOS architectures', () => {
  assert.throws(() => getMacFfmpegUrl('ia32'), /Unsupported macOS FFmpeg architecture: ia32/);
});

test('getWindowsFfmpegSources prefers the essentials build (real ffmpeg.exe)', () => {
  const sources = getWindowsFfmpegSources();
  assert.equal(sources.length, 2);
  assert.equal(sources[0].label, 'gyan.dev essentials');
  assert.equal(sources[0].archiveType, '7z');
  assert.match(sources[0].url, /ffmpeg-release-essentials\.7z$/);
  assert.equal(sources[1].label, 'BtbN GitHub Releases');
  assert.equal(sources[1].archiveType, 'zip');
  assert.match(sources[1].url, /win64-gpl-shared\.zip$/);
});
