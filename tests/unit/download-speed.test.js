import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSpeedTracker, formatEta } from '../../electron/renderer/download-speed.js';

test('velocidade media a partir de amostras', () => {
  const tracker = createSpeedTracker();
  tracker.sample(0, 0);
  tracker.sample(1_000_000, 1000);
  tracker.sample(3_000_000, 3000);
  // 3 MB em 3 s = 1 MB/s
  assert.equal(tracker.speedBps(), 1_000_000);
});

test('sem amostras suficientes retorna 0', () => {
  const tracker = createSpeedTracker();
  assert.equal(tracker.speedBps(), 0);
  tracker.sample(100, 0);
  assert.equal(tracker.speedBps(), 0);
});

test('ETA estimado a partir da velocidade media', () => {
  const tracker = createSpeedTracker();
  tracker.sample(0, 0);
  tracker.sample(2_000_000, 2000); // 1 MB/s
  // faltam 8 MB -> ~8 s
  assert.equal(tracker.etaSeconds(10_000_000), 8);
});

test('ETA e null sem velocidade ou sem restante', () => {
  const tracker = createSpeedTracker();
  assert.equal(tracker.etaSeconds(1000), null);
  tracker.sample(0, 0);
  tracker.sample(1000, 1000);
  assert.equal(tracker.etaSeconds(1000), 0);
});

test('formatEta formata segundos em texto curto', () => {
  assert.equal(formatEta(5), '5s');
  assert.equal(formatEta(65), '1m05s');
  assert.equal(formatEta(3661), '1h01m');
  assert.equal(formatEta(null), '—');
  assert.equal(formatEta(0), '0s');
});
