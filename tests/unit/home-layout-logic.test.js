import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  STEP_TO_STAGE,
  stageForStep,
  setActiveStep,
  markAllPreviousAsDone,
} from '../../electron/renderer/shared/progress.js';
import { syncWelcome } from '../../electron/renderer/video-tab-dom.js';

function fakeStepperEl() {
  const classes = new Set();
  return {
    classList: {
      add: (c) => classes.add(c),
      remove: (c) => classes.delete(c),
      toggle: (c, force) => { if (force) classes.add(c); else classes.delete(c); },
      contains: (c) => classes.has(c),
    },
    _classes: classes,
  };
}

function fakeState() {
  return {
    steps: { 1: fakeStepperEl(), 2: fakeStepperEl(), 3: fakeStepperEl() },
    fields: {
      url: { value: '' },
      welcome: { hidden: false },
    },
    media: null,
    qualities: [],
  };
}

test('STEP_TO_STAGE mapeia os 6 passos antigos para 3 etapas', () => {
  assert.deepEqual({ ...STEP_TO_STAGE }, {
    ffmpeg: 1, url: 1, variant: 2, file: 2, dir: 2, download: 3,
  });
  assert.equal(stageForStep('url'), 1);
  assert.equal(stageForStep('variant'), 2);
  assert.equal(stageForStep('download'), 3);
  assert.equal(stageForStep('inexistente'), 1);
});

test('setActiveStep marca a etapa correspondente como ativa', () => {
  const state = fakeState();
  setActiveStep(state, 'variant');
  assert.equal(state.steps[2].classList.contains('is-active'), true);
  assert.equal(state.steps[1].classList.contains('is-active'), false);
  assert.equal(state.steps[3].classList.contains('is-active'), false);
});

test('markAllPreviousAsDone marca etapas anteriores como concluidas', () => {
  const state = fakeState();
  markAllPreviousAsDone(state, 'download');
  assert.equal(state.steps[1].classList.contains('is-done'), true);
  assert.equal(state.steps[2].classList.contains('is-done'), true);
  assert.equal(state.steps[3].classList.contains('is-done'), false);
});

test('syncWelcome: visivel so com aba vazia (sem URL e sem analise)', () => {
  const state = fakeState();
  syncWelcome(state);
  assert.equal(state.fields.welcome.hidden, false, 'aba vazia mostra boas-vindas');

  state.fields.url.value = 'https://exemplo.com/video.m3u8';
  syncWelcome(state);
  assert.equal(state.fields.welcome.hidden, true, 'com URL oculta');

  state.fields.url.value = '';
  state.media = { title: 'Video' };
  syncWelcome(state);
  assert.equal(state.fields.welcome.hidden, true, 'com analise oculta');
});
