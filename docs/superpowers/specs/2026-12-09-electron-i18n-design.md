# Electron i18n (pt/en/es) — design

Data: 2026-12-09 · Status: aguardando aprovação · Escopo: somente Electron (CLI fora)

## Intenção

O Electron hoje é PT-BR hardcoded (`<html lang="pt-BR">`, templates em
`electron/templates/*.html` e ~5.300 linhas de renderer JS com strings em
português). Objetivo: UI em **pt/en/es**, com idioma do sistema
pré-selecionado na primeira execução, fallback **en**, preferência do usuário
persistida e troca **imediata** sem reiniciar.

## Decisões (aprovadas na conversa)

- **Abordagem A** — dicionários próprios, sem dependência nova (respeita a CSP
  atual `script-src 'self'` e o preload sandboxado).
- **Escopo completo** — todos os templates + todos os textos gerados em JS.
- **Troca imediata** — salvar nas configurações re-renderiza a UI na hora.

## Resolução do idioma

Ordem de precedência:

1. `settings.language` salvo (`'pt' | 'en' | 'es'`), se válido.
2. Primeiro idioma de `app.getPreferredSystemLanguages()` (main process) cujo
   prefixo seja `pt`, `en` ou `es` (ex.: `pt-BR` → `pt`, `es-419` → `es`).
3. Fallback: `'en'`.

O main resolve uma vez no bootstrap e expõe via preload
(`window.api.getSystemLanguage()` → IPC `app:system-language`, ou incluído na
resposta de `settings:get`). O renderer nunca lê `navigator.language` — fonte
única no main, testável.

## Persistência

- Nova chave `language` em `src/core/settings/defaults.js`:
  `language: 'en'` no `DEFAULT_SETTINGS` + entrada no `SCHEMA`.
- Validação: `coerce.js` aceita apenas `pt|en|es`; qualquer outro valor mantém
  o atual. Chave desconhecida continua ignorada (comportamento atual).
- Na primeira execução (sem `language` salvo), o main grava o idioma do
  sistema resolvido — assim o seletor já nasce pré-selecionado e a escolha
  fica estável mesmo se o usuário mudar o idioma do SO depois.
- `transcribeLang` (idioma da transcrição Whisper) **não** muda: é outra
  preferência, independente do idioma da UI.

## Arquitetura

```
electron/renderer/i18n/
  index.js        # estado atual, t(key, params), setLanguage(), applyI18n(root)
  locales/pt.js   # dicionário fonte (chaves)
  locales/en.js   # tradução completa
  locales/es.js   # tradução completa
```

- **HTML estático** (`index.html` + `templates/*.html`): elementos ganham
  `data-i18n="chave"` (texto), `data-i18n-attr="placeholder:chave;title:chave"`
  (atributos) e `data-i18n-html="chave"` apenas onde o HTML interno é seguro
  (strings próprias, nunca input do usuário). O texto em PT permanece como
  conteúdo inicial — sem JS, a UI continua legível (progressive enhancement).
- **JS dinâmico** (renderers de abas, fila, histórico, arquivos, transcrição,
  tradução, tutorial, batch, toasts): toda string visível passa por
  `t('chave', { nome })` com interpolação `{nome}`. Datas/números usam
  `Intl.DateTimeFormat`/`Intl.NumberFormat` com o locale atual.
- **Troca imediata**: `setLanguage(lang)` persiste via `settings:update`,
  atualiza `document.documentElement.lang`, roda `applyI18n(document)` e
  dispara um evento `streamgrab:language-changed`; os painéis re-renderizam
  suas listas a partir do estado que já possuem (fila/histórico/jobs em
  memória), sem novo fetch de dados.
- **Seletor**: `<select data-setting="language">` em `templates/settings.html`
  com Português/English/Español; ao salvar, `panel-settings.js` chama
  `setLanguage()` quando o valor muda (mesmo padrão do tema atual).

## Fora de escopo

- CLI (`bin/streamgrab.mjs`, `src/cli/`) — continua como está.
- Logs do engine/core em PT (são logs técnicos, não UI).
- Notificações do SO e diálogos nativos (`dialog.*`) — ficam no idioma do SO.
- Pluralização complexa: usar chaves separadas quando necessário
  (`items_one`/`items_other`) em vez de motor de plural.

## Testes

- Unitários (node:test, padrão do repo):
  - resolução: `pt-BR→pt`, `es-419→es`, `fr-FR→en`, lista vazia→`en`,
    preferência salva vence o sistema;
  - `coerce`: `language` inválido mantém atual; válido persiste;
  - paridade de chaves: `pt`, `en` e `es` têm exatamente o mesmo conjunto de
    chaves (falha se faltar tradução);
  - `t()`: interpolação e fallback para `en` quando a chave falta no idioma.
- Integração: `settings:get` devolve `language` resolvido na primeira
  execução; `settings:update` com idioma inválido é ignorado.
- Manual: abrir o app com SO em pt/en/es/fr e trocar o idioma nas
  configurações conferindo abas, fila, histórico, transcrição e tutorial.

## Riscos

- Volume: ~611 linhas de HTML + ~5.300 de JS — a migração é mecânica, mas
  longa; strings montadas por concatenação precisam virar chaves com
  parâmetros para não quebrar a gramática en/es.
- Strings com HTML (ex.: mensagens com `<b>`) exigem `data-i18n-html` com
  cuidado para nunca interpolar input do usuário sem escape.
