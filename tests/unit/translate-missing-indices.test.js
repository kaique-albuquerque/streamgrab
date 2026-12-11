import { test } from 'node:test';
import assert from 'node:assert/strict';
import { translateSrt } from '../../src/translate/pipeline.js';

function cue(index, text) {
  return { index, startMs: index * 2000, endMs: index * 2000 + 1500, lines: [text] };
}

/** Chat fake: na 1ª chamada omite o índice 424; na 2ª (retry) completa. */
function chatOmitting424() {
  let calls = 0;
  return async ({ user }) => {
    calls += 1;
    const out = {};
    for (const line of user.split('\n').slice(1)) {
      const idx = Number(line.split('|')[0].trim());
      if (calls === 1 && idx === 424) continue; // omite de propósito
      out[idx] = `traduzido ${idx}`;
    }
    return out;
  };
}

test('bloco sem um indice: retry so com os faltantes completa a traducao', async () => {
  const cues = [cue(423, 'hello'), cue(424, 'world'), cue(425, 'again')];
  const { cues: out } = await translateSrt({
    cues,
    chat: chatOmitting424(),
    sourceLang: 'en',
    targetLang: 'pt',
  });
  assert.equal(out.length, 3);
  assert.equal(out[1].translatedLines.join(' '), 'traduzido 424');
});

test('indice que o modelo nunca devolve: mantem o texto original (nao derruba tudo)', async () => {
  const cues = [cue(1, 'hello'), cue(2, 'world')];
  const chat = async ({ user }) => {
    const out = {};
    for (const line of user.split('\n').slice(1)) {
      const idx = Number(line.split('|')[0].trim());
      if (idx !== 2) out[idx] = `traduzido ${idx}`;
    }
    return out;
  };
  const { cues: out } = await translateSrt({ cues, chat, sourceLang: 'en', targetLang: 'pt' });
  assert.equal(out[0].translatedLines.join(' '), 'traduzido 1');
  assert.equal(out[1].translatedLines.join(' '), 'world', 'fallback para o original');
});
