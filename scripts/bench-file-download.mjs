/**
 * Benchmark manual: download de arquivo pesado com limite de velocidade
 * POR CONEXÃO no servidor (cenário onde multi-conexão acelera).
 *
 * Uso: node scripts/bench-file-download.mjs [tamanhoMB] [limiteMBpsPorConexao]
 * Ex.: node scripts/bench-file-download.mjs 200 5
 */
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

import { startFileDownload } from '../electron/ipc/file/download-service.js';

const SIZE_MB = Number(process.argv[2] || 200);
const PER_CONN_MBPS = Number(process.argv[3] || 5);
const TOTAL = SIZE_MB * 1024 * 1024;
const CHUNK = 64 * 1024;
const DELAY_MS = Math.round((CHUNK / (PER_CONN_MBPS * 1024 * 1024)) * 1000);

const content = Buffer.alloc(TOTAL, 7);
let active = 0;
let peak = 0;

const server = http.createServer((req, res) => {
  if (req.method === 'HEAD') {
    res.writeHead(200, { 'Content-Length': TOTAL, 'Accept-Ranges': 'bytes', 'Content-Type': 'application/octet-stream' });
    res.end();
    return;
  }
  const range = req.headers.range;
  let start = 0;
  let end = TOTAL - 1;
  if (range) {
    const m = /bytes=(\d+)-(\d*)/.exec(range);
    start = Number(m[1]);
    end = m[2] ? Number(m[2]) : TOTAL - 1;
  }
  res.writeHead(range ? 206 : 200, {
    'Content-Range': `bytes ${start}-${end}/${TOTAL}`,
    'Content-Length': end - start + 1,
    'Accept-Ranges': 'bytes',
  });
  active++;
  peak = Math.max(peak, active);
  let pos = start;
  const timer = setInterval(() => {
    if (pos > end) {
      clearInterval(timer);
      active--;
      res.end();
      return;
    }
    const slice = content.subarray(pos, Math.min(pos + CHUNK, end + 1));
    pos += slice.length;
    if (!res.write(slice)) {
      // backpressure simples: aguarda drenar
    }
  }, DELAY_MS);
  res.on('close', () => { clearInterval(timer); active = Math.max(0, active - 1); });
});

await new Promise((r) => server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${server.address().port}/pesado.bin`;
console.log(`Servidor: ${SIZE_MB} MB, limite ${PER_CONN_MBPS} MB/s por conexão (~${DELAY_MS}ms/64KB)\n`);

async function bench(label, opts) {
  const output = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'sg-bench-')), 'out.bin');
  peak = 0;
  const decisions = [];
  const t0 = Date.now();
  const res = await startFileDownload({
    url, output, headers: {}, signal: new AbortController().signal,
    onTurboDecision: (d) => decisions.push(d),
    ...opts,
  });
  const secs = (Date.now() - t0) / 1000;
  const mbps = res.bytesDownloaded / secs / 1024 / 1024;
  const ok = fs.readFileSync(output).equals(content);
  console.log(`${label}: modo=${res.mode} tempo=${secs.toFixed(1)}s velocidade=${mbps.toFixed(1)} MB/s picoConexoes=${peak} integro=${ok}`);
  if (decisions.length) {
    const last = decisions[decisions.length - 1];
    console.log(`  decisoes adaptativas: ${decisions.length} (ultima: ${last.concurrency} conexoes, ${last.reasonCode})`);
  }
  fs.rmSync(path.dirname(output), { recursive: true, force: true });
  return secs;
}

const tSeq = await bench('Sequencial (1 conexao)', { mode: 'manual', preset: 'custom', concurrency: 1 });
const tAuto = await bench('Automatico (Smart Turbo, teto 100)', { mode: 'auto' });
const tMan = await bench('Manual 16 conexoes', { mode: 'manual', preset: 'custom', concurrency: 16 });

console.log(`\nGanho Automatico vs sequencial: ${(tSeq / tAuto).toFixed(1)}x | Manual16 vs sequencial: ${(tSeq / tMan).toFixed(1)}x`);
server.close();
process.exit(0);
