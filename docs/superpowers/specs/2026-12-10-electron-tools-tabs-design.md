# Electron: sub-guias Transcrever · Traduzir · Converter — design

Data: 2026-12-10 · Status: aguardando aprovação · Escopo: somente Electron (view Transcrever)

## Intenção

A view Transcrever acumula três ferramentas independentes numa página só:
transcrição Whisper (engine + modelos + jobs), conversão MP4→MKV (card
solto) e tradução de legendas (modelos llama + jobs). Quem quer só traduzir
ou só converter precisa rolar por tudo. Objetivo: **sub-guias internas**
(Transcrever · Traduzir · Converter) dentro da área atual, mantendo o menu
principal com 6 itens — cada ferramenta com seu card e sua lista, sem
poluir o topo.

Decisões aprovadas: **Opção A** (sub-guias internas) + **conversão nos dois
sentidos** (MP4↔MKV, remux sem re-encodar).

## Estrutura nova

```
[ Transcrever ] [ Traduzir ] [ Converter ]      ← sub-guias (pills)
┌─────────────────────────────────────────────┐
│ Transcrever: engine + modelos + nova + jobs │
│ Traduzir:    modelos + origem/destino + jobs│
│ Converter:   direção + arquivo + progresso  │
└─────────────────────────────────────────────┘
```

- As sub-guias são pills no topo da view (mesmo visual da navegação
  principal), com `role="tablist"`/`aria-selected`.
- Cada painel é uma `<section>` própria; só a ativa é visível. Os painéis
  JS existentes (`createConvertPanel`, `createTranslatePanel`, modelos
  Whisper, jobs) são reutilizados sem mudança de lógica — só muda onde o
  HTML vive e quem chama `refresh()` (a sub-guia ativa).
- Estado da sub-guia ativa persiste em `localStorage` (padrão do tema) —
  reabrir o app volta para a última ferramenta usada.

## Conversão MP4↔MKV (dois sentidos)

Hoje `convertToMkv` é só para MKV, com guarda “já é MKV”. Generalização
mínima em `src/convert/`:

- Novo parâmetro `targetContainer: 'mkv' | 'mp4'` (default `'mkv'`,
  compatível com chamadas atuais).
- Saída default: `<base>.<alvo>` ao lado do original, via
  `nextAvailableName` (nunca sobrescreve).
- Guarda simétrica: se a extensão de entrada já é o alvo, retorna
  `alreadyInTarget: true` sem rodar o FFmpeg (mantém `alreadyMkv` como
  alias para compatibilidade).
- Remux continua `-c copy -map 0` (sem re-encode, ~1-2s/hora). Codecs
  incompatíveis com o contêiner de destino falham com erro claro (o FFmpeg
  recusa e o arquivo parcial é removido, como hoje).
- UI: seletor de direção (“MP4 → MKV” / “MKV → MP4”) + botão selecionar
  arquivo + progresso + cancelar (mesmo painel atual, com o novo campo).

## Arquivos

- `electron/templates/transcribe.html` — sub-guias + 3 seções
  (`view-transcribe`, `view-translate`, `view-convert` como painéis internos).
- `electron/renderer/panel-transcribe/controller.js` — alternância de
  sub-guias, refresh só do painel ativo, persistência em localStorage.
- `electron/renderer/panel-convert.js` — lê a direção escolhida e envia
  `targetContainer` no `convertStart`.
- `electron/security-payloads-convert.js` — valida `targetContainer`
  (`mkv|mp4`, default `mkv`).
- `electron/ipc/convert-handlers.js` — repassa o alvo ao core.
- `src/convert/index.js` — `convertToMkv` aceita `targetContainer`
  (mantém nome/export para compatibilidade; novo alias `convertVideo`).
- `electron/styles-transcribe.css` (ou `styles-home.css`) — pills das
  sub-guias.
- i18n: `tools.transcribe`, `tools.translate`, `tools.convert`,
  `convert.direction`, `convert.toMkv`, `convert.toMp4` nos 3 dicionários.

## Fora de escopo

- Menu principal (continua com 6 itens).
- Mudar modelos, filas ou persistência dos jobs.
- Re-encode para codecs incompatíveis (continua remux; erro claro se o
  FFmpeg recusar).

## Testes

- Unitários: alternância de sub-guia (só a ativa visível, aria-selected);
  persistência da sub-guia; `convertToMkv` com alvo mp4 (saída `.mp4`,
  guarda já-no-alvo); validação do payload (`targetContainer` inválido →
  default); paridade i18n.
- Regressão: suíte completa; ≤150 linhas por arquivo.
- Manual: abrir cada sub-guia, converter MP4→MKV e MKV→MP4, traduzir um
  .srt, transcrever um vídeo — nos 3 idiomas/temas.

## Riscos

- Refresh preguiçoso: painéis inativos não devem perder eventos de
  progresso (os handlers continuam registrados; só o `refresh()` inicial
  fica sob demanda).
- `localStorage` indisponível em teste: leitura defensiva (try/catch),
  igual ao tema.
