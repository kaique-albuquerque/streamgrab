import { parseAttributes } from './attributes.js';

/**
 * Interpreta uma linha `#EXT-X-BYTERANGE:<n>[@<o>]`.
 * Sem offset, o range comeca onde o anterior terminou (RFC 8216 4.3.2.2).
 * @returns {{length:number, offset:number|null}|null}
 */
export function parseByteRange(value) {
  const m = String(value ?? '').match(/^\s*(\d+)(?:@(\d+))?\s*$/);
  if (!m) return null;
  return { length: Number(m[1]), offset: m[2] === undefined ? null : Number(m[2]) };
}

/**
 * Interpreta uma playlist de segmentos (variant/media).
 *
 * Retorna:
 *  - segments: [{ uri, key, range }]  URIs dos segmentos (com a chave AES
 *    ativa e o `#EXT-X-BYTERANGE` resolvido, se houver)
 *  - keys:     [{ uri, iv, method }]   chaves de criptografia distintas (#EXT-X-KEY)
 *  - maps:     [{ uri, range }]       segmentos de inicialização (#EXT-X-MAP, fMP4)
 *  - targetDuration
 */
export function parseSegmentPlaylist(text) {
  const lines = text.split(/\r?\n/).map((l) => l.trim());
  const segments = [];
  const keys = new Map();
  const maps = new Map();
  let targetDuration = 0;
  let totalDuration = 0;
  let currentKey = null;
  let pendingExtinf = null;
  let pendingRange = null;
  let rangeCursor = 0;

  for (const line of lines) {
    if (line.startsWith('#EXT-X-TARGETDURATION:')) {
      targetDuration = parseInt(line.split(':')[1], 10) || 0;
    } else if (line.startsWith('#EXTINF:')) {
      const dur = parseFloat(line.slice('#EXTINF:'.length).split(',')[0]);
      pendingExtinf = Number.isFinite(dur) ? dur : null;
    } else if (line.startsWith('#EXT-X-BYTERANGE:')) {
      pendingRange = parseByteRange(line.slice('#EXT-X-BYTERANGE:'.length));
    } else if (line.startsWith('#EXT-X-KEY:')) {
      const attrs = parseAttributes(line.slice('#EXT-X-KEY:'.length));
      const method = String(attrs.METHOD || 'NONE').toUpperCase();
      if (method === 'NONE') {
        currentKey = null;
      } else if (attrs.URI) {
        currentKey = { uri: attrs.URI, iv: attrs.IV || '', method };
        if (!keys.has(attrs.URI)) keys.set(attrs.URI, currentKey);
      }
    } else if (line.startsWith('#EXT-X-MAP:')) {
      const attrs = parseAttributes(line.slice('#EXT-X-MAP:'.length));
      if (attrs.URI && !maps.has(attrs.URI)) {
        const range = parseByteRange(attrs.BYTERANGE);
        maps.set(attrs.URI, {
          uri: attrs.URI,
          range: range ? { length: range.length, offset: range.offset ?? 0 } : null,
        });
      }
    } else if (line && !line.startsWith('#')) {
      // Linha de URI de segmento (segue a linha #EXTINF).
      let range = null;
      if (pendingRange) {
        range = { length: pendingRange.length, offset: pendingRange.offset ?? rangeCursor };
        rangeCursor = range.offset + range.length;
      }
      segments.push({ uri: line, key: currentKey ? { ...currentKey } : null, range });
      if (pendingExtinf !== null) totalDuration += pendingExtinf;
      pendingExtinf = null;
      pendingRange = null;
    }
  }

  return {
    segments,
    keys: [...keys.values()],
    maps: [...maps.values()],
    targetDuration,
    totalDuration,
  };
}
