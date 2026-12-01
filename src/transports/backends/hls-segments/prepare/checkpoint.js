/**
 * HLS segments — emissão de checkpoints de segmento.
 */

import { createSegmentCheckpoint, createSegmentTaskId } from '../../../../core/models/index.js';
import { segmentRepresentationId } from '../fetch.js';

/**
 * Cria a função que monta e entrega os checkpoints ao consumidor.
 *
 * @returns {(payload?: object) => object}
 */
export function createCheckpointEmitter({ parsed, mediaBase, preferredVariantPath, onCheckpoint }) {
  const representationId = segmentRepresentationId(preferredVariantPath, mediaBase);

  return ({
    taskState = 'downloading',
    completedSegmentIds = [],
    segmentStatuses = new Map(),
    diagnostics = {},
  } = {}) => {
    const cp = createSegmentCheckpoint({
      backend: 'hls-segments', manifestUrl: mediaBase, outputMode: 'single', taskState,
      segments: parsed.segments.map((segment, index) => {
        const base = createSegmentTaskId({
          stream: 'video', representationId, segmentIndex: index,
        });
        const range = segment.range || null;
        return {
          id: range ? `${base}@${range.offset}+${range.length}` : base,
          stream: 'video',
          representationId,
          index,
          url: new URL(segment.uri, mediaBase).toString(),
          range,
          status: segmentStatuses.get(range ? `${base}@${range.offset}+${range.length}` : base) || 'pending',
        };
      }),
      completedSegmentIds, diagnostics,
    });
    onCheckpoint?.(cp);
    return cp;
  };
}
