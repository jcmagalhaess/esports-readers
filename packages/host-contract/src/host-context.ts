import { InjectionToken, type Signal, inject } from '@angular/core';
import type { GameId } from './game-id.js';

export type Theme = 'light' | 'dark';

/**
 * Estado do host visível para o remote.
 *
 * Todo campo é `Signal<T>`, nunca `WritableSignal<T>`: o remote **lê** o estado
 * e só o muta por `HostActions`. Expor o signal gravável daria a qualquer um dos
 * quatro remotes o poder de escrever na URL e no tema dos outros, sem que o host
 * soubesse de onde veio a escrita.
 */
export interface HostState {
  /** Jogo ativo, derivado do primeiro segmento da URL. */
  readonly selectedGame: Signal<GameId | null>;
  /**
   * Seção ativa, validada contra a lista de seções **do host**, ou `null`.
   *
   * Do host, e não contra o `manifest.tabs` do remote: a barra de navegação
   * existe antes de qualquer remote carregar e continua utilizável se o remote
   * cair. `manifest.tabs` diz quais dessas seções o remote implementa — serve
   * para o host distinguir "este jogo não tem esta seção" de "o remote ainda
   * não respondeu", não para autorizar a navegação.
   */
  readonly activeTab: Signal<string | null>;
  readonly theme: Signal<Theme>;
  /** Já normalizada pelo host. Texto puro, nunca HTML. */
  readonly searchQuery: Signal<string>;
  /** IANA. Default `America/Fortaleza`. */
  readonly timezone: Signal<string>;
  /**
   * Relógio do host, no fuso selecionado.
   *
   * Fonte única: o remote formata a partir daqui e não chama `new Date()`. Dois
   * relógios na mesma tela divergem, e o do remote não sabe do fallback para o
   * relógio do dispositivo que o host sinaliza na UI.
   */
  readonly now: Signal<Date>;
}

export interface RemoteError {
  /** De onde veio, dentro do remote. Ex.: `'match-list'`. */
  readonly scope: string;
  readonly message: string;
  readonly cause?: unknown;
}

export interface AnalyticsEvent {
  readonly name: string;
  readonly payload?: Readonly<Record<string, string | number | boolean>>;
}

export interface NavigateExtras {
  readonly queryParams?: Readonly<Record<string, string>>;
  readonly replaceUrl?: boolean;
}

/**
 * O único canal de escrita do remote para o host.
 *
 * Toda implementação valida a entrada antes de agir — são chamadas vindas de
 * outro bundle, não de código local.
 */
export interface HostActions {
  /**
   * Pede a troca de aba. Quem escreve na URL e no estado é o host, que recusa
   * um `tabId` fora do `manifest.tabs` do jogo ativo.
   */
  setActiveTab(tabId: string): void;

  /**
   * Navega **dentro** do jogo ativo: o host prefixa o segmento do jogo.
   *
   * Cada comando precisa ser um segmento de rota seguro. `..`, caminho
   * absoluto e URL externa são recusados — o remote não navega o host para
   * fora de si mesmo.
   */
  navigate(commands: readonly string[], extras?: NavigateExtras): void;

  /** O remote reporta falha própria; o host decide o que mostrar. */
  reportError(error: RemoteError): void;

  track(event: AnalyticsEvent): void;
}

export interface HostContext {
  /** Major implementada pelo host, para o remote conferir simetricamente. */
  readonly contractVersion: number;
  readonly state: HostState;
  readonly actions: HostActions;
}

/**
 * Único transporte entre host e remote.
 *
 * Funciona porque `@angular/core` e este pacote são compartilhados como
 * singleton na federação: o `inject()` do remote alcança o root injector do
 * host e encontra o **mesmo** token. Se as versões divergirem, cada lado
 * carrega a própria cópia, os tokens deixam de ser o mesmo objeto e a injeção
 * devolve `null` — silenciosamente, sem erro de build.
 *
 * Nada de `window.__ESR_*`, `postMessage` ou `CustomEvent`: qualquer script da
 * página forja essas mensagens e o host não tem como atribuir origem.
 */
export const ESR_HOST_CONTEXT = new InjectionToken<HostContext>('ESR_HOST_CONTEXT');

/**
 * Acesso ao contexto a partir de um remote, com erro legível em vez de `null`.
 *
 * O modo de falha que isto nomeia é o mais caro de diagnosticar na federação:
 * remote servido sozinho em dev, ou descasamento de versão compartilhada.
 */
export function injectHostContext(): HostContext {
  const context = inject(ESR_HOST_CONTEXT, { optional: true });

  if (!context) {
    throw new Error(
      '[esr] ESR_HOST_CONTEXT indisponível. O remote está rodando fora do host, ' +
        'ou @esr/host-contract não está compartilhado como singleton entre os dois ' +
        'lados da federação. Em dev isolado, proveja createTestHostContext().'
    );
  }

  return context;
}
