# esports-readers — Host (Shell)

Host de uma federação de micro frontends de esports. Este repositório é **só a casca**:
top bar, game rail lateral, sidebar de conteúdo auxiliar, seletor de fuso e roteamento.
Cada jogo vive em um repositório próprio e é carregado em runtime.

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
| `src/app/core/layout/` | Shell visual: game rail, topbar, sidebar, `<ng-content>` do remote |
| `src/app/core/top-bar/` | Navegação auxiliar (`MENU_AUX`) prefixada pelo `routeMFESignal` |
| `src/app/core/sidebar/` | Play Now, Weekly Ranking, Leagues |
| `src/app/core/timezone-select/` | Fuso + relógio, default `America/Fortaleza` |
| `src/app/shared/configs/menu.config.ts` | `MENU`, `MENU_AUX`, `routeMFESignal` |
| `public/federation.manifest*.json` | Mapa `remoteName → remoteEntry.json` (dev / prod) |
| `federation.config.mjs` | Pacotes compartilhados, `denseExternals`, `skip` |
| `packages/host-contract/` | `@esr/host-contract` — tipos, token de DI e validação da fronteira |

## Estado atual vs. estado-alvo

Boa parte do que os agentes abaixo governam **ainda não existe**. Não trate as seções
seguintes como descrição do código de hoje; trate como o contrato que está sendo construído.

Existe hoje: federação com um único remote (`esr-valorant`), rail + topbar + sidebar,
`routeMFESignal`, seletor de fuso com fallback para o relógio do dispositivo, `coming-soon`,
e o pacote **`@esr/host-contract` 1.0.0** (`packages/host-contract/`) com os tipos, o token
e a validação de runtime — já compartilhado como singleton no `remoteEntry.json`, mas ainda
**sem consumidor**: ninguém provê `ESR_HOST_CONTEXT` no host.

Ainda **não** existe: o `HostStateService` que implementa o contrato, estado global
(`selectedGame`, `activeTab`, `theme`, `searchQuery`), dark mode, tipografia Inter, CSP,
Playwright, remotes `esr-cs2` / `esr-lol` / `esr-r6`. O `MENU` já aponta para
`/league-of-legends` e `/rainbow-six`, que hoje caem no catch-all; **CS2 não está no `MENU`
nem no manifesto**.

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
   não derruba o shell: o rail, a topbar e a sidebar continuam de pé e o outlet mostra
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
- Textos de UI em inglês; comentários e docs em português.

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
