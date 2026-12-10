# Electron: dropdown customizado (select elegante) — design

Data: 2026-12-10 · Status: aguardando aprovação · Escopo: somente Electron

## Intenção

Os `<select>` nativos do Electron são “parrutos”: só o botão é estilizado
(`.sort-select` pill em [styles-history.css](/Users/kaiquealbuquerque/Downloads/streamgrab/electron/styles-history.css:78));
a lista aberta é a do sistema operacional, fora do tema do app. Objetivo:
um dropdown customizado único, elegante e imersivo — no mesmo idioma visual
dos modais existentes (tutorial/batch/preview: overlay, card centralizado,
`--panel`, `--line-strong`, sombra, animação `tour-fade-in`) — aplicado em
**todos** os menus suspensos do Electron.

## Decisão (aprovada na conversa)

- **Opção A** — componente customizado global (não modal por campo, não
  cosmética no botão nativo).
- **Escopo: todos os selects** — settings (idioma, qualidade padrão, formato
  de vídeo, áudio, tema), histórico (ordenação), arquivos (modo, preset),
  transcrição (idioma, modelo), tradução (modelo) e faixa de áudio da aba.

## Arquitetura

```
electron/renderer/custom-select.js   # enhanceSelect(select): cria botão + lista
electron/styles-select.css           # visual do botão, lista, itens, animações (≤150 linhas)
```

- **Progressive enhancement:** o `<select>` nativo continua no DOM (apenas
  visualmente oculto, mas acessível). O componente customizado é uma camada
  por cima: botão que espelha o valor atual + lista de opções.
- **Fonte única de verdade:** o `<select>` nativo. Toda mudança na lista
  customizada escreve no select e dispara `change` — settings
  (`data-setting`), histórico, arquivos e transcrição continuam funcionando
  sem alteração de lógica.
- **Opções dinâmicas:** selects populados em JS (modelos Whisper/tradução,
  faixas de áudio) são observados via `MutationObserver` — opções novas
  aparecem na lista customizada automaticamente.
- **Templates:** abas de vídeo são clonadas de `<template>`; o enhancement
  roda na criação de cada aba (e para os selects estáticos, na inicialização
  dos painéis).
- **i18n:** rótulos das opções continuam vindo do `<option>` (já traduzidos
  via `data-i18n`); ao trocar o idioma, o botão customizado é ressincronizado
  a partir do texto atual das options.

## Visual

- Botão: pill com borda `--line`, fundo `--panel-2`, chevron em SVG inline,
  hover com brilho `--accent`, foco visível com anel `--accent`.
- Lista: card flutuante (`--panel`, borda `--line-strong`, raio 14px, sombra
  `--shadow`, `backdrop-filter: blur(10px)`), entrada com fade+slide
  (120ms), itens com hover `--bg-soft`, item selecionado com check `--accent`
  e fundo translúcido.
- Posicionamento: abaixo do botão (acima se faltar espaço), largura mínima
  do botão, `max-height` com scroll estilizado.
- Tema claro/escuro via variáveis existentes — nenhum valor hardcoded novo.

## Acessibilidade

- Botão com `aria-haspopup="listbox"`, `aria-expanded`; lista
  `role="listbox"`, itens `role="option"` com `aria-selected`.
- Teclado: `↑`/`↓` navegam, `Enter`/`Espaço` selecionam, `Esc` fecha,
  `Tab` fecha e segue o foco. Foco volta ao botão ao fechar.
- Fecha ao clicar fora, ao rolar a página (reposiciona) e ao redimensionar.

## Fora de escopo

- Diálogos nativos do SO (`dialog.*`) — continuam do sistema.
- CLI — não tem selects gráficos.

## Testes

- Unitários: `enhanceSelect` cria botão/lista a partir das options; clique
  no item atualiza o select e dispara `change`; opções dinâmicas via
  MutationObserver; teclado (setas/Enter/Esc).
- Regressão: suíte unitária completa verde; relatório de linhas ≤150
  (CSS novo em arquivo próprio, JS em módulo próprio).
- Manual: abrir cada tela com selects nos temas claro/escuro e nos 3 idiomas.

## Riscos

- Selects dentro de `<template>` clonado: o enhancement precisa rodar por
  clone (não global uma única vez).
- Listas longas (modelos): `max-height` + scroll evitam overflow.
- CSP: nenhum recurso externo; ícones em SVG inline.
