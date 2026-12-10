/**
 * Preferência de qualidade padrão (settings.defaultQuality).
 *
 * Valores fechados do menu suspenso: 'best' | '1080p' | '720p' | '480p' |
 * '360p' | 'lowest'. As variantes já vêm ordenadas da melhor para a pior
 * (height/bandwidth desc nos providers); a preferência só muda a
 * pré-seleção — o usuário pode trocar clicando em outra variante.
 */

export const DEFAULT_QUALITIES = Object.freeze(['best', '1080p', '720p', '480p', '360p', 'lowest']);
export const DEFAULT_QUALITY = 'best';

export function isDefaultQuality(value) {
  return DEFAULT_QUALITIES.includes(value);
}

/** Teto de altura (px) de um valor como '720p'; null para best/lowest. */
function heightCap(quality) {
  const match = /^(\d+)p$/.exec(String(quality || ''));
  return match ? Number(match[1]) : null;
}

/**
 * Escolhe a variante pré-selecionada conforme a preferência.
 * - best: primeira variante (melhor disponível);
 * - NNNp: maior variante com height ≤ NNN (se nenhuma tiver height, a de
 *   maior bandwidth); se todas passarem do teto, a menor;
 * - lowest: última variante.
 * Valor inválido ou lista vazia: primeira variante / null.
 */
export function pickVariantByDefaultQuality(variants, quality) {
  if (!Array.isArray(variants) || variants.length === 0) return null;
  const pref = isDefaultQuality(quality) ? quality : DEFAULT_QUALITY;
  if (pref === 'best') return variants[0];
  if (pref === 'lowest') return variants[variants.length - 1];

  const cap = heightCap(pref);
  const withinCap = variants.filter((v) => Number(v.height) > 0 && Number(v.height) <= cap);
  if (withinCap.length > 0) return withinCap[0];
  if (variants.some((v) => Number(v.height) > 0)) return variants[variants.length - 1];
  return variants[0];
}
