# Changelog — @esr/host-contract

Formato: [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/). Semver conforme a
tabela em `README.md`.

Lembrete: bump de **major** aqui obriga a publicar `esr-valorant`, `esr-cs2`, `esr-lol` e
`esr-r6` no mesmo ciclo. Versão diferente entre host e remote quebra o singleton e
`inject(ESR_HOST_CONTEXT)` devolve `null` em runtime, sem erro de build.

## [1.0.0] — 2026-12-18

Primeira versão. `CONTRACT_VERSION = 1`.

### Adicionado

- `ESR_HOST_CONTEXT`, `HostContext`, `HostState`, `HostActions` — o canal único entre host
  e remote, por injeção de dependência. Estado exposto como `Signal<T>` somente leitura;
  escrita só por `actions`.
- `injectHostContext()`, com mensagem de erro que nomeia os dois modos de falha reais
  (remote isolado em dev; descasamento de versão compartilhada).
- `GAME_IDS` / `GameId` / `isGameId` — lista fechada dos quatro jogos.
- `RemoteManifest`, `RemoteTab`, `RemoteRoutesModule`, `RemoteManifestModule` — a forma dos
  dois exposes obrigatórios de todo remote.
- `parseRemoteManifest()` e `describeRejection()` — validação de runtime do manifesto,
  devolvendo union em vez de exceção.
- `isSafeText`, `isSafeRouteSegment`, `normalizeSearchQuery` — validação do texto que
  atravessa a fronteira.
- `CONTRACT_VERSION`, `DEFAULT_TIMEZONE` (`America/Fortaleza`) e `LIMITS`.
- Subpath `@esr/host-contract/testing` com `createTestHostContext()`, fora do bundle de
  produção.

### Notas

- `@angular/core` e `@angular/router` são peer dependencies; os dois já são singletons na
  federação.
- Instale com `--save-exact` nos remotes.
