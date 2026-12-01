/**
 * HLS segments — montagem da fila de segmentos e retomada por checkpoint.
 */

import fs from 'node:fs';

import { createSegmentTaskId } from '../../../../core/models/index.js';
import { segmentRepresentationId, localSegmentPath } from '../fetch.js';

/**
 * Identidade de um segmento para o checkpoint.
 *
 * Range requests (EXT-X-BYTERANGE) compartilham a mesma URL e só diferem pelo
 * offset — sem o range no id, todos colapsam em `:seg:0` e o resume marca
 * todos como baixados sem baixar nada.
 */
function segmentKey({ representationId, index, range }) {
  const base = createSegmentTaskId({ stream: 'video', representationId, segmentIndex: index });
  return range ? `${base}@${range.offset}+${range.length}` : base;
}

/**
 * Monta a fila de segmentos e restaura o estado a partir do checkpoint.
 *
 * @returns {{ queue: Array, segMap: Map, completedSegmentIds: Set,
 *             segmentStatuses: Map, fallbackExt: string }}
 */
export function buildSegmentQueue({
  parsed, mediaBase, workDir, preferredVariantPath, checkpoint,
}) {
  const representationId = segmentRepresentationId(preferredVariantPath, mediaBase);
  const fallbackExt = parsed.maps.length > 0 ? 'mp4' : 'ts';

  const segMap = new Map();
  const completedSegmentIds = new Set();
  const segmentStatuses = new Map();
  const checkpointCompletedIds = new Set(
    Array.isArray(checkpoint?.completedSegmentIds)
      ? checkpoint.completedSegmentIds.map((v) => String(v || '')).filter(Boolean) : []
  );

  const queue = parsed.segments.map((segment, index) => ({
    index,
    url: new URL(segment.uri, mediaBase).toString(),
    uri: segment.uri,
    range: segment.range || null,
    local: localSegmentPath(workDir, index, segment.uri, fallbackExt),
    segmentId: segmentKey({ representationId, index, range: segment.range }),
  }));

  for (const item of queue) {
    if (checkpointCompletedIds.has(item.segmentId) && fs.existsSync(item.local)) {
      completedSegmentIds.add(item.segmentId);
      segmentStatuses.set(item.segmentId, 'completed');
      segMap.set(item.url, item.local);
    }
  }

  // IMPORTANTE: só devolve os segmentos que realmente precisam de download.
  // O `pendingQueue` é preenchido a partir desta lista; se ela vier completa,
  // os workers não acham trabalho e o backend reporta sucesso sem baixar nada
  // (o FFmpeg acaba de fazer o trabalho por via das dúvidas, 1 conexão).
  const pending = queue.filter(
    (item) => !completedSegmentIds.has(item.segmentId) || !fs.existsSync(item.local),
  );

  // Índice posicional de TODOS os segmentos (baixados ou não). Com
  // EXT-X-BYTERANGE várias linhas compartilham a mesma URL e só o índice as
  // distingue na hora de reescrever a playlist local.
  const byPosition = new Map(queue.map((item) => [item.index, item]));

  return { queue: pending, segMap, byPosition, completedSegmentIds, segmentStatuses, fallbackExt };
}
