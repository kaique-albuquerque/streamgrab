/**
 * HLS segments — download de chaves, init maps e escrita da playlist local.
 */

import fs from 'node:fs';
import path from 'node:path';

import { rewritePlaylist, extForUri } from '../../../curl/index.js';
import { fetchBinary } from '../fetch.js';

/** Baixa as chaves AES e devolve o mapa URL → arquivo local. */
export async function downloadKeyFiles({ parsed, mediaBase, headers, signal, workDir }) {
  const keyFiles = new Map();
  for (const key of parsed.keys) {
    const keyUrl = new URL(key.uri, mediaBase).toString();
    const local = path.join(workDir, `key_${keyFiles.size}.bin`);
    const r = await fetchBinary(keyUrl, headers, signal);
    fs.writeFileSync(local, r.data);
    keyFiles.set(keyUrl, local);
  }
  return keyFiles;
}

/** Baixa os init maps (fMP4) e devolve o mapa URL → arquivo local. */
export async function downloadMapFiles({ parsed, mediaBase, headers, signal, workDir }) {
  const mapFiles = new Map();
  for (const map of parsed.maps) {
    const mapUrl = new URL(map.uri, mediaBase).toString();
    const local = path.join(workDir, `init_${mapFiles.size}.${extForUri(map.uri, 'mp4')}`);
    // O init é prefixo do mesmo arquivo que os byteranges referenciam; já
    // baixá-lo por Range evita receber o arquivo inteiro (era 350 MB para um
    // init de 840 bytes).
    const range = map.range || { offset: 0, length: 1 };
    const r = await fetchBinary(mapUrl, headers, signal, range);
    fs.writeFileSync(local, r.data);
    mapFiles.set(mapUrl, local);
  }
  return mapFiles;
}

/**
 * Reescreve a playlist trocando as URIs dos segmentos pelos arquivos locais.
 *
 * Usa `byPosition` (Map<index, item>) quando disponível: com EXT-X-BYTERANGE
 * várias linhas compartilham a mesma URL e só o índice as distingue.
 */
function rewriteSegments(text, { segMap, byPosition, baseUrl }) {
  let index = 0;
  return text
    .split(/\r?\n/)
    .map((rawLine) => {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) return rawLine;
      const item = byPosition?.get(index);
      const local = item?.local || segMap.get(new URL(line, baseUrl).toString());
      index += 1;
      return local ? path.basename(local) : line;
    })
    .join('\n');
}

/** Escreve a playlist com as referências locais e devolve o caminho. */
export function writeLocalPlaylist({
  workDir, mediaText, segMap, byPosition, keyFiles, mapFiles, mediaBase,
}) {
  const localPlaylist = path.join(workDir, 'local.m3u8');
  const withLocalSegments = rewriteSegments(mediaText, {
    segMap, byPosition, baseUrl: mediaBase,
  });
  fs.writeFileSync(
    localPlaylist,
    rewritePlaylist(withLocalSegments, segMap, keyFiles, mapFiles, mediaBase),
    'utf8'
  );
  return localPlaylist;
}
