# Electron: nova página inicial (layout) — design

Data: 2026-12-10 · Status: aguardando aprovação · Escopo: somente layout da view Vídeos (aba)

## Intenção

A página inicial atual mistura tudo de uma vez: caixa ASCII técnica no topo,
sidebar de 6 passos do CLI, formulário completo, qualidades, metadados,
áudio/legendas e log — antes de qualquer ação. O usuário não sabe onde
começar nem qual é o próximo passo. Objetivo: um **fluxo guiado em 3 etapas**
(① Cole a URL → ② Escolha a qualidade → ③ Baixe) com hierarquia clara,
**sem mudar funcionalidade** (mesmos campos, eventos e handlers).

Fora de escopo (decisão do usuário): tutorial/onboarding novo — fica para
depois. GIFs atuais (`assets/download_platform.gif`, `download_youtube.gif`)
são reutilizados no card de boas-vindas.

## Problemas atuais (auditoria)

1. Topo técnico (ASCII “HLS/DASH/YouTube via FFmpeg + curl-impersonate” +
   subtítulo sobre o CLI) — jargão de desenvolvedor na primeira impressão.
2. Sidebar de 6 passos ocupa espaço permanente e compete com o formulário.
3. Cinco botões de ação com o mesmo peso visual; “Analisar” (obrigatório)
   não se destaca; “Baixar agora” não é o CTA óbvio.
4. Qualidades/metadados/áudio/log visíveis (vazios) antes da análise.
5. Sem nenhum exemplo visual do fluxo na própria página.

## Novo layout (por aba de vídeo)

```
┌──────────────────────────────────────────────────────────────┐
│ ●─① Cole a URL ── ② Escolha a qualidade ── ③ Baixe          │  stepper discreto
├──────────────────────────────────────────────────────────────┤
│ [🎬 Boas-vindas — só quando a aba está vazia]                │
│  GIF do fluxo (download_platform.gif)  +  texto curto        │
│  “Cole a URL do vídeo e clique em Analisar”                  │
│  [Como obter a URL? → modal existente]                       │
├──────────────────────────────────────────────────────────────┤
│ URL [______________________________________________]         │
│ Nome [________]  Pasta [________] [Escolher]                 │
│ ⚡ Turbo [toggle]                                            │
│ [ Analisar playlist ]  ▶ Pré-visualizar                      │
│ ── Opções avançadas (recolhível) ──                          │
│   (nome/pasta/turbo migram para cá? NÃO — ver abaixo)        │
├──────────────────────────────────────────────────────────────┤
│ Qualidades (após analisar; pré-seleção = preferência)        │
│ Metadados (após analisar)                                    │
│ 🎵 Áudio e legendas (após analisar, se houver faixas)        │
├──────────────────────────────────────────────────────────────┤
│ [ Baixar agora ]  [Adicionar à fila]  [Cancelar]             │
│ Progresso: barra + % + velocidade/ETA (sem log aberto)       │
│ ▸ Detalhes técnicos (log recolhido)                          │
└──────────────────────────────────────────────────────────────┘
```

Decisões concretas:

- **Topbar:** sai a caixa ASCII; entra marca limpa (logo + nome) e subtítulo
  voltado ao usuário (“Baixe vídeos de qualquer site — cole a URL e pronto”,
  via i18n). Navegação, tema, lote e nova aba permanecem.
- **Stepper:** substitui a sidebar de 6 passos por 3 etapas horizontais no
  topo do card da aba, ligadas aos estados existentes
  (`setActiveStep`/`markAllPreviousAsDone`): URL preenchida → etapa 2;
  análise concluída → etapa 3 ativa; download → concluída.
- **Boas-vindas:** card visível apenas quando a aba está “vazia” (sem URL e
  sem análise). Contém o GIF atual, uma frase de orientação e o botão
  “Como obter a URL?” (reusa `showUrlHelp` existente). Some ao digitar a URL
  ou analisar. Sem tutorial novo.
- **Formulário:** URL em destaque (campo grande, full-width). Nome, pasta e
  Turbo continuam visíveis (são usados sempre), mas em linha secundária
  compacta. Botões: **Analisar** como primário; Pré-visualizar ao lado.
- **Pós-análise:** qualidades, metadados e áudio/legendas aparecem só após
  analisar (hoje já têm `hidden` parcial — padronizar: card de qualidades
  também começa oculto com estado vazio amigável).
- **Ação final:** “Baixar agora” vira o CTA grande (accent) abaixo das
  qualidades; “Adicionar à fila” e “Cancelar” secundários. O bloco de
  progresso (barra, %, tempo/tamanho/velocidade) fica logo abaixo; o log
  (`<pre>`) vai para um `<details>` “Detalhes técnicos” recolhido.
- **Modo atual/Saída** (hoje na sidebar): viram uma linha discreta de status
  no rodapé do card (“Pronto para baixar • Downloads/video.mp4”).

## Arquivos

- `electron/index.html` — topbar (marca/subtítulo), sem ASCII.
- `electron/templates/tab.html` — nova ordem dos cards + stepper + boas-vindas.
- `electron/templates/tab/sidebar.html` → removido (substituído pelo stepper).
- `electron/templates/tab/form-card.html` — URL em destaque, ações reorganizadas.
- `electron/templates/tab/progress.html` — CTA + progresso + log em `<details>`.
- `electron/templates/tab/qualities.html` — começa oculto.
- `electron/styles-home.css` (novo, ≤150 linhas) — stepper, boas-vindas, CTA.
- `electron/renderer/video-tab-dom.js` — coleta dos novos campos (stepper,
  welcome, details) sem quebrar os existentes.
- `electron/renderer/shared/progress.js` — `setActiveStep` mapeia para o
  stepper de 3 etapas (ffmpeg/url → 1; variant/file/dir → 2; download → 3).
- `electron/renderer/video-tabs/tab-lifecycle.js` — mostrar/ocultar
  boas-vindas conforme URL/análise.
- i18n: novas chaves `home.*` (boas-vindas, stepper, detalhes técnicos) nos
  3 dicionários; remover chaves da sidebar antiga.

## Fora de escopo

- Tutorial/onboarding interativo novo (depois).
- Regravar GIFs (reutilizar os atuais).
- Mudanças nas views Fila/Histórico/Arquivos/Transcrever/Configurações.
- Qualquer mudança de comportamento de download/análise/fila.

## Testes

- Unitários: stepper reflete o estado (etapa ativa/concluída); boas-vindas
  visível só com aba vazia; `collectTabFields` inclui os novos campos;
  paridade i18n das novas chaves; guarda anti-hardcoded continua verde.
- Regressão: suíte unitária completa; ≤150 linhas por arquivo.
- Manual: abrir o app, digitar URL, analisar, escolher qualidade, baixar —
  conferindo stepper, boas-vindas e log recolhido nos 3 idiomas/temas.

## Riscos

- `setActiveStep` é usado em vários pontos com os nomes antigos
  (`ffmpeg/url/variant/file/dir/download`) — o mapeamento para 3 etapas deve
  preservar a API para não tocar em todos os chamadores.
- Templates clonados por aba: boas-vindas/stepper precisam funcionar por
  clone (estado independente por aba).
- Testes existentes que buscam elementos da sidebar antiga podem precisar
  de ajuste de seletor (não de comportamento).
