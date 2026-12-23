# esports-readers — Host (Shell)

Host de uma federação de micro frontends de esports. Este repositório é **só a casca**:
barra superior de uma linha (marca, seções, relógio, tema), game rail lateral e roteamento.
Cada jogo vive em um repositório próprio e é carregado em runtime.

O host **não** tem sidebar de conteúdo nem campo de busca: os dois são escopados ao jogo e
pertencem ao shell. Ao lado da rail, o remote recebe 100% da largura restante, sem gutter do
host — quem decide os respiros do conteúdo é o shell.

- Stack: **Angular 22** + **Native Federation** (`@angular-architects/native-federation`), SCSS,
  Angular Material, Bootstrap, FontAwesome. Node **24.x** (`.nvmrc`).
- Deploy: Vercel (`vercel.json`), saída em `dist/esports-readers/browser`.
- **Não é React.** Onde a discussão de micro frontends fala em *Error Boundary*, *Suspense* ou
  *import maps*, aqui o equivalente é `ErrorHandler` + `withNavigationErrorHandler` + `@defer`
  + o `importMap` que o `es-module-shims` monta a partir do `remoteEntry.json`.

## Comandos

```bash
nvm use && npm ci
npm start          # :4200 (o remote precisa estar de pé em :4300)
npm run build      # produção → dist/esports-readers/browser
npm test           # Karma + Jasmine
npm run build:contract   # só @esr/host-contract
```

O repositório é um **npm workspace** (`packages/*`). Hooks `pre*` na raiz compilam
`@esr/host-contract` antes de `start`, `build`, `test` e `watch` — inclusive na Vercel, sem
configuração extra.

## Mapa do repositório

| Caminho | Papel |
| --- | --- |
| `src/main.ts` | `initFederation(manifest)` **antes** do bootstrap — é a única ordem válida |
| `src/bootstrap.ts` | `bootstrapApplication(AppComponent, appConfig)` |
| `src/app/app.routes.ts` | Rotas do host + `loadRemoteModule` por jogo + catch-all `coming-soon` |
| `src/app/core/host-state/` | `HostStateService` — dono único do estado global e das ações do contrato |
| `src/app/core/remote-outlet/` | Carga do remote com timeout, validação de manifesto e fallback |
| `src/app/core/header/` | Barra fixa de uma linha: marca, seções, relógio, tema, botão do drawer |
| `src/app/core/game-rail/` | Rail de jogos: coluna no desktop, drawer no mobile |
| `src/app/core/clock/` | `zonedTime` — conversão de fuso, usada pelo relógio do host |
| `src/styles/_tokens.scss` | **Contrato visual** com os remotes: custom properties `--esr-*` |
| `src/app/shared/configs/games.config.ts` | Registro `GameId` ↔ slug ↔ sigla ↔ remote |
| `src/app/shared/configs/sections.config.ts` | As seis seções do Host |
| `src/app/shared/configs/remote-sections.config.ts` | Tradução `id` da seção ↔ caminho de rota no remote |
| `src/app/core/layout/` | Composição: skip link, header, rail, outlet |
| `src/app/core/timezone-select/` | Fuso + relógio, default `America/Fortaleza` |
| `public/federation.manifest*.json` | Mapa `remoteName → remoteEntry.json` (dev / prod) |
| `federation.config.mjs` | Pacotes compartilhados, `denseExternals`, `skip` |
| `packages/host-contract/` | `@esr/host-contract` — tipos, token de DI e validação da fronteira |

## Estado atual vs. estado-alvo

Boa parte do que os agentes abaixo governam **ainda não existe**. Não trate as seções
seguintes como descrição do código de hoje; trate como o contrato que está sendo construído.

Existe hoje: shell visual completo (header fixo de uma linha, game rail com drawer mobile,
seis seções, relógio BRT, dark mode), tokens de design, `@esr/host-contract` 1.0.0,
`HostStateService` provido em `ESR_HOST_CONTEXT`, e carga de remote com timeout, validação
de manifesto e fallback.

Ainda **não** existe: remotes `esr-cs2` / `esr-lol` / `esr-r6` (os três caem no fallback de
"fora do ar", o que é o comportamento certo), CSP e demais headers em `vercel.json`,
Playwright/E2E, e o conteúdo das seções — que é de cada shell, não do Host.

**Sobre o vocabulário de rota dos remotes:** o `id` da seção do Host é o segmento público
da URL, e o remote deveria rotear por ele. O `esr-valorant` publicado não roteia — ele usa
`event`, `live` e `stats` contra `events`, `live-play` e `statistics` do Host, dentro de um
layout sem segmento próprio. Como rota filha que não casa não dá erro, e sim devolve a
navegação ao catch-all, três das seis abas caíam em `coming-soon` com o remote no ar.
`remote-sections.config.ts` + `withSectionAliases` clonam a rota do remote sob o `id` do
Host. É compatibilidade, não contrato: quando o remote passar a rotear pelo `id`, a entrada
sai do mapa e nada mais muda.

**Sobre `./manifest`:** o contrato o declara obrigatório, mas o Host **não** recusa um
remote que não o exponha — o `esr-valorant` publicado hoje não expõe, e precisa continuar
abrindo. A falha vira aviso no console; o único efeito é o Host não saber quais seções
aquele jogo implementa (`activeSectionSupported()` fica `null`).

## Camada visual

Tokens em `src/styles/_tokens.scss`, como **custom properties CSS**, não SCSS nem Tailwind.
A razão é de arquitetura, não de gosto: classe utilitária só existe se o build que a gerou
rodou, e o build do Host não gera o CSS dos remotes — cada um dos quatro precisaria de uma
config espelhada. Uma custom property em `:root` é lida por qualquer CSS da página, venha
de onde vier. Os valores da marca são os da paleta Tailwind do spec (`blue-600` `#2563eb`,
`indigo-600` `#4f46e5`), fixados para não depender de ninguém ter Tailwind.

Renomear um token `--esr-*` é mudança quebrante para os quatro remotes.

---

# Contrato Host ↔ Shell

> **Os tipos vivem em `packages/host-contract/`** — essa é a fonte da verdade, não este
> arquivo. O que está aqui são as invariantes e o porquê; a forma exata está no código e no
> `packages/host-contract/README.md`. Não copie assinatura para cá: duplicata diverge.
>
> Host e remotes dependem da **mesma versão exata** (`--save-exact`), compartilhada como
> singleton no `remoteEntry.json`.

## 1. Como o remote é descoberto

O host resolve remotes pelo manifesto, nunca por URL hardcoded no código:

```jsonc
// public/federation.manifest.json (dev)
{ "esr-valorant": "http://localhost:4300/remoteEntry.json" }
```

A troca dev↔prod é `fileReplacements` em `angular.json`, não `if (production)`.

## 2. O que o remote expõe

Todo remote **deve** expor exatamente dois entry points:

| Expose | Tipo | Obrigatório |
| --- | --- | --- |
| `./<Game>` | `{ routes: Routes }` | sim |
| `./manifest` | `{ manifest: RemoteManifest }` | sim |

Formas em `RemoteRoutesModule` e `RemoteManifestModule`
(`packages/host-contract/src/remote-manifest.ts`).

Regra dura: o host **lê** o manifesto do remote, mas trata todo campo como entrada não
confiável. Quem aplica isso é `parseRemoteManifest(value, expectedGameId)`, que devolve
`{ ok: true, manifest } | { ok: false, reason }` — union, e não exceção, porque recusar um
remote é caminho **esperado**: o host degrada para o fallback e segue de pé.

O que ela recusa, e por quê, está em `packages/host-contract/README.md`. Os dois pontos que
não são óbvios:

- **`title` / `label` com `<` ou `>` são recusados.** A defesa contra XSS é a interpolação
  do Angular, no render — isto é tripwire, para o dia em que o valor encostar num
  `[innerHTML]` ou num log que não escapa.
- **Caracteres bidi (U+202A–U+202E, U+2066–U+2069) são recusados, não higienizados.** Um
  `title` com U+202E renderiza invertido e se passa por outro jogo. Manifesto recusado cai
  num fallback visível; higienizar em silêncio entrega uma tela errada que ninguém percebe.

## 3. O que o host injeta

Transporte: **injeção de dependência do Angular**, via `ESR_HOST_CONTEXT`, provido no root
injector do host. Funciona porque `@angular/core` **e** `@esr/host-contract` são singletons
na federação — o `inject()` do remote alcança o injector do host e encontra o mesmo token.

Forma em `packages/host-contract/src/host-context.ts`: `HostContext` = `{ contractVersion,
state, actions }`, com `state` reunindo `selectedGame`, `activeTab`, `theme`, `searchQuery`,
`timezone` e `now`, e `actions` reunindo `setActiveTab`, `navigate`, `reportError` e `track`.

Implementado por `HostStateService.asContext()`. Três pontos que não se leem no tipo:

- **`GameId` ≠ slug de URL.** O contrato usa `lol` e `r6`; as rotas e os assets usam
  `league-of-legends` e `rainbow-six`. A tradução é `games.config.ts`, decisão do host — o
  remote declara só o `id`.
- **`activeTab` só existe depois de `registerManifest()`.** Sem manifesto validado o host
  não sabe quais abas existem, então um segmento na URL não vira aba ativa só por estar lá.
  Enquanto a carga de remote não chamar `registerManifest`, `activeTab` é sempre `null`.
- **Ação recusada não lança.** Uma exceção atravessaria a fronteira para dentro do remote.
  O host recusa, escreve no console e segue de pé.

### Regras do contrato

1. **Sentido único de escrita.** O remote **lê** `HostState` e **só** muta o host por
   `HostActions`. Signal do host exposto ao remote é `Signal<T>`, nunca `WritableSignal<T>`.
2. **Sem canal global.** `window.__ESR_*`, `postMessage` e `CustomEvent` no `document` estão
   proibidos como transporte entre host e remote: qualquer script da página forja essas
   mensagens, e não há como atribuir origem. Só o token de DI.
3. **Um relógio.** `America/Fortaleza` é o default do host; o remote formata a partir de
   `state.now()` e `state.timezone()`, nunca de `new Date()` próprio.
4. **`activeTab` pertence ao host.** O remote pede a troca (`setActiveTab`); quem escreve na
   URL e no estado é o host.
5. **Degradação é do host.** Remote fora do ar, lento ou com `contractVersion` incompatível
   não derruba o shell: o rail e o header continuam de pé e o outlet mostra
   fallback. O catch-all `coming-soon` já é o piso disso.
6. **Versões Angular travadas.** Native Federation só deduplica com versão **exata** nos dois
   lados. Subir Angular aqui exige subir nos quatro remotes no mesmo passo — senão o remote
   carrega o próprio `@angular/core` e a DI quebra na fronteira, sem erro de build.

## 4. Convenções de código do host

- Componentes standalone, `inject()` em vez de constructor injection em código novo.
- Estado em **signals**; RxJS só na borda de I/O (`HttpClient`, eventos do Router).
- Código novo usa `ChangeDetectionStrategy.OnPush`. O código existente declara `Eager`
  (o antigo `Default`); não migre em lote sem necessidade.
- Comentário explica **porquê**, não o quê — veja `timezone-select.service.ts` como padrão.
- Textos de UI em **português** — é a língua de quem lê a tela. Identificadores
  seguem em inglês: `id` de seção, `GameId`, slug de rota, nome de expose e tudo
  que atravessa a fronteira da federação são endereço, não texto. `sections.config.ts`
  é o exemplo: `label: 'Estatísticas'` com `id: 'statistics'`.
- Comentários e docs em português.

---

# Agentes e ordem de trabalho

Instruções completas em `.claude/agents/`. Cada agente tem Escopo, Regras de Ouro,
Checklist de Review e Entregáveis.

| Agente | Dono de |
| --- | --- |
| [`backend`](.claude/agents/backend.md) | `@esr/host-contract`, OpenAPI, BFF/proxy, cache e rate limit de metadados |
| [`frontend`](.claude/agents/frontend.md) | Carga dos remotes, fallback, estado global, rotas, relógio |
| [`ui-ux`](.claude/agents/ui-ux.md) | Shell visual, tokens de design, light/dark, tipografia, responsivo |
| [`qa`](.claude/agents/qa.md) | Integração Host↔Shell, remote offline/lento, E2E, a11y |
| [`redteam`](.claude/agents/redteam.md) | Ataque na fronteira Host↔Remote |
| [`cybersecurity`](.claude/agents/cybersecurity.md) | CSP, CORS, SRI, sanitização, `npm audit` |

## Ordem

```
backend ──► frontend ──► ui-ux ──► qa ──► redteam ──► cybersecurity
   │            │                          ▲              │
   └── tipos ───┘                          └── regressão ─┘
```

1. **backend** fecha os tipos e o versionamento antes de qualquer implementação. Nada de
   `any` atravessando a fronteira.
2. **frontend** implementa a carga, o estado e a degradação contra esses tipos.
3. **ui-ux** veste o shell com tokens; não altera lógica de federação.
4. **qa** cobre o contrato com testes, incluindo remote offline/lento.
5. **redteam** ataca o que os três construíram e entrega PoCs reproduzíveis.
6. **cybersecurity** endurece o que o redteam achou e o que é preventivo (CSP, CORS, SRI).
   Toda correção volta para **qa** como teste de regressão.

Mudança no contrato (`@esr/host-contract`) é **sempre** um PR do `backend` primeiro, com bump
de major quando quebra, e só depois os PRs dos consumidores. Nenhum agente edita o contrato
de passagem.
