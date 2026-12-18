# @esr/host-contract

Contrato da fronteira Host ↔ Remote da federação **esports-readers**: tipos, o token de DI
e a validação de runtime. É o único lugar onde essa forma é definida — host e os quatro
remotes dependem **da mesma versão** deste pacote.

Vive em `packages/host-contract/` do repositório host e é publicado como pacote privado.
Mora aqui, e não em repositório próprio, porque o host é quem define o contrato; os remotes
consomem a versão publicada.

## Por que a versão precisa bater exatamente

O Native Federation só deduplica um pacote compartilhado quando as versões são **iguais**.
Com versões diferentes, cada lado carrega a própria cópia do módulo, o `ESR_HOST_CONTEXT`
deixa de ser o mesmo objeto e `inject(ESR_HOST_CONTEXT)` devolve `null` no remote — em
runtime, sem erro de build. É a mesma armadilha do `@angular/core` descrita no README da
raiz.

Por isso o pacote é declarado `singleton: true, strictVersion: true`. Confira no
`remoteEntry.json` depois de um build:

```bash
node -e "console.log(require('./dist/esports-readers/browser/remoteEntry.json').shared.find(s=>s.packageName==='@esr/host-contract'))"
```

## Instalação em um remote

```bash
npm i @esr/host-contract@1.0.0 --save-exact
```

`--save-exact` não é zelo: um `^1.0.0` que resolva para `1.0.1` em um lado e `1.0.0` no
outro quebra o singleton.

Peer dependencies: `@angular/core` e `@angular/router`, já compartilhados na federação.

## Uso — lado do host

```ts
import { ESR_HOST_CONTEXT, type HostContext } from '@esr/host-contract';

providers: [
  { provide: ESR_HOST_CONTEXT, useFactory: (): HostContext => inject(HostStateService).asContext() },
]
```

Ao carregar um remote, valide o `./manifest` antes de usá-lo:

```ts
import { parseRemoteManifest, describeRejection } from '@esr/host-contract';

const result = parseRemoteManifest(mod.manifest, 'valorant');

if (!result.ok) {
  // Caminho esperado, não excepcional: degrade para o fallback e siga de pé.
  showFallback(describeRejection(result.reason));
  return;
}
```

## Uso — lado do remote

```ts
import { injectHostContext } from '@esr/host-contract';

const host = injectHostContext();

host.state.now();             // relógio do host, no fuso selecionado
host.state.searchQuery();     // já normalizada
host.actions.setActiveTab('matches');
```

O remote **lê** `state` e só escreve por `actions`. Os signals expostos são `Signal<T>`,
nunca `WritableSignal<T>`.

Rodando o remote isolado em dev, não há host para injetar. Use o dublê:

```ts
import { createTestHostContext } from '@esr/host-contract/testing';

const { context } = createTestHostContext({ selectedGame: 'valorant' });
providers: [{ provide: ESR_HOST_CONTEXT, useValue: context }];
```

`/testing` é subpath separado justamente para não entrar em bundle de produção por descuido.

## O que a validação recusa

`parseRemoteManifest` trata o manifesto como entrada hostil e devolve uma union
(`{ ok: true } | { ok: false, reason }`) em vez de lançar — recusar um remote é caminho
esperado.

| Entrada | Resultado |
| --- | --- |
| `id` fora de `GAME_IDS` | recusado |
| `id` diferente do que o host pediu | recusado (manifesto trocado) |
| `contractVersion` ≠ a do host | recusado |
| `title` vazio, longo demais, com `<`/`>`, controle ou bidi | recusado |
| `tabs[].id` com `..`, `/`, `javascript:`, maiúscula | recusado |
| `tabs[].id` duplicado, ou mais de `LIMITS.maxTabs` abas | recusado |
| `__proto__` no JSON | aceito e **inerte** — a saída é um objeto novo, só com os campos conhecidos |

Sobre `<`/`>`: a defesa contra XSS é a interpolação do Angular, no render. A recusa aqui é
tripwire — esses caracteres não têm uso legítimo em nome de jogo, e recusar evita que o
valor um dia encoste num `[innerHTML]` ou num log que não escapa.

Sobre bidi (U+202A–U+202E, U+2066–U+2069): um `title` com U+202E renderiza invertido e pode
se passar por outro jogo. A política é **rejeitar, não higienizar** — manifesto recusado cai
no fallback visível e o autor conserta; higienizar em silêncio entrega uma tela errada que
ninguém percebe. A exceção é `normalizeSearchQuery`, que vem do usuário e precisa funcionar.

## Versionamento

`CONTRACT_VERSION` (em `src/version.ts`) é a **major** do contrato e é o que o host compara
com o `contractVersion` do remote em runtime. A major do pacote npm acompanha.

| Mudança | Semver | `CONTRACT_VERSION` |
| --- | --- | --- |
| Campo opcional novo, constante nova | minor | inalterada |
| Correção sem mudança de forma | patch | inalterada |
| Remover/renomear campo, estreitar tipo, mudar semântica, apertar validação | **major** | **+1** |

Apertar a validação é major mesmo sem mudar tipo: um manifesto que passava deixa de passar.

Bump de major obriga a publicar os quatro remotes no mesmo ciclo. Veja `CHANGELOG.md`.

## Build

```bash
npm run build:contract      # da raiz do repositório
```

Roda automaticamente antes de `npm start`, `npm run build`, `npm test` e `npm run watch`
(hooks `pre*` na raiz), então a Vercel compila o contrato antes do host sem configuração
extra.

O `tsconfig` usa `module: nodenext` de propósito: o pacote é consumido como ESM real pelo
`es-module-shims`, que exige especificador completo. Com `moduleResolution: bundler` o `tsc`
emitiria `from './version'` sem extensão e o import quebraria em runtime, sem erro de
compilação.
