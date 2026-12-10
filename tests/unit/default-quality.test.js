import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_QUALITIES,
  isDefaultQuality,
  pickVariantByDefaultQuality,
} from '../../src/core/settings/default-quality.js';
import { coerce } from '../../src/core/settings/coerce.js';

const VARIANTS = [
  { uri: 'v2160.m3u8', height: 2160, bandwidth: 20_000_000 },
  { uri: 'v1080.m3u8', height: 1080, bandwidth: 8_000_000 },
  { uri: 'v720.m3u8', height: 720, bandwidth: 4_000_000 },
  { uri: 'v480.m3u8', height: 480, bandwidth: 2_000_000 },
  { uri: 'v360.m3u8', height: 360, bandwidth: 1_000_000 },
];

test('DEFAULT_QUALITIES tem os valores do menu suspenso', () => {
  assert.deepEqual([...DEFAULT_QUALITIES], ['best', '1080p', '720p', '480p', '360p', 'lowest']);
});

test('isDefaultQuality valida o conjunto fechado', () => {
  assert.equal(isDefaultQuality('best'), true);
  assert.equal(isDefaultQuality('720p'), true);
  assert.equal(isDefaultQuality('4k'), false);
  assert.equal(isDefaultQuality(''), false);
  assert.equal(isDefaultQuality(720), false);
});

test('best escolhe a primeira (melhor) variante', () => {
  assert.equal(pickVariantByDefaultQuality(VARIANTS, 'best'), VARIANTS[0]);
});

test('1080p/720p escolhem a maior variante ate o teto', () => {
  assert.equal(pickVariantByDefaultQuality(VARIANTS, '1080p'), VARIANTS[1]);
  assert.equal(pickVariantByDefaultQuality(VARIANTS, '720p'), VARIANTS[2]);
  assert.equal(pickVariantByDefaultQuality(VARIANTS, '480p'), VARIANTS[3]);
  assert.equal(pickVariantByDefaultQuality(VARIANTS, '360p'), VARIANTS[4]);
});

test('teto acima de todas escolhe a melhor; abaixo de todas, a menor', () => {
  const small = VARIANTS.slice(2); // máx 720p
  assert.equal(pickVariantByDefaultQuality(small, '1080p'), small[0]);
  assert.equal(pickVariantByDefaultQuality(VARIANTS, '360p'), VARIANTS[4]);
});

test('lowest escolhe a última variante', () => {
  assert.equal(pickVariantByDefaultQuality(VARIANTS, 'lowest'), VARIANTS[VARIANTS.length - 1]);
});

test('sem height usa bandwidth como desempate; lista vazia retorna null', () => {
  const noHeight = [
    { uri: 'a', bandwidth: 5_000_000 },
    { uri: 'b', bandwidth: 1_000_000 },
  ];
  assert.equal(pickVariantByDefaultQuality(noHeight, '720p'), noHeight[0]);
  assert.equal(pickVariantByDefaultQuality([], 'best'), null);
  assert.equal(pickVariantByDefaultQuality(null, 'best'), null);
});

test('valor invalido cai para best', () => {
  assert.equal(pickVariantByDefaultQuality(VARIANTS, '4k'), VARIANTS[0]);
  assert.equal(pickVariantByDefaultQuality(VARIANTS, ''), VARIANTS[0]);
});

test('coerce defaultQuality invalido mantem atual', () => {
  assert.equal(coerce('defaultQuality', '720p', 'best'), '720p');
  assert.equal(coerce('defaultQuality', '4k', 'best'), 'best');
  assert.equal(coerce('defaultQuality', 720, 'best'), 'best');
});
