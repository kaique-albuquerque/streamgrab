/**
 * Validação das respostas do modelo por bloco.
 */

/** Erro: a resposta não trouxe todos os índices pedidos. */
export class MissingIndicesError extends Error {
  /**
   * @param {number[]} missing - Índices ausentes, em ordem crescente
   */
  constructor(missing) {
    super(`Resposta do modelo sem os índices: ${missing.join(', ')}`);
    this.name = 'MissingIndicesError';
    this.missing = missing;
  }
}

/**
 * Índices do bloco ausentes (ou com texto vazio) na resposta, em ordem.
 *
 * @param {Array} block - Cues do bloco
 * @param {object} response - Mapa índice → texto
 * @returns {number[]}
 */
export function findMissingIndices(block, response) {
  const missing = [];
  for (const cue of block) {
    const value = response?.[cue.index];
    if (typeof value !== 'string' || !value.trim()) missing.push(cue.index);
  }
  return missing.sort((a, b) => a - b);
}

/**
 * Garante que a resposta traz todos os índices do bloco, com texto não-vazio.
 *
 * @param {Array} block - Cues do bloco
 * @param {object} response - Mapa índice → texto
 * @throws {MissingIndicesError} Quando falta algum índice
 */
export function assertAllIndices(block, response) {
  const missing = findMissingIndices(block, response);
  if (missing.length) throw new MissingIndicesError(missing);
}