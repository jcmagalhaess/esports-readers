import { type WritableSignal, signal } from '@angular/core';
import type { GameId } from './game-id.js';
import type {
  AnalyticsEvent,
  HostContext,
  NavigateExtras,
  RemoteError,
  Theme,
} from './host-context.js';
import { CONTRACT_VERSION, DEFAULT_TIMEZONE } from './version.js';

/**
 * Dublê do host, para teste e para rodar um remote isolado em dev.
 *
 * Exportado em `@esr/host-contract/testing`, e não na raiz, para que não entre
 * no bundle de produção de ninguém por descuido de import.
 */
export interface TestHostContext {
  readonly context: HostContext;
  /** Signals graváveis para dirigir o cenário — o que o contrato não expõe. */
  readonly state: {
    readonly selectedGame: WritableSignal<GameId | null>;
    readonly activeTab: WritableSignal<string | null>;
    readonly theme: WritableSignal<Theme>;
    readonly searchQuery: WritableSignal<string>;
    readonly timezone: WritableSignal<string>;
    readonly now: WritableSignal<Date>;
  };
  /** Chamadas recebidas, em ordem, para asserção. */
  readonly calls: {
    readonly setActiveTab: string[];
    readonly navigate: { commands: readonly string[]; extras?: NavigateExtras }[];
    readonly reportError: RemoteError[];
    readonly track: AnalyticsEvent[];
  };
}

export interface TestHostContextOptions {
  readonly selectedGame?: GameId | null;
  readonly activeTab?: string | null;
  readonly theme?: Theme;
  readonly searchQuery?: string;
  readonly timezone?: string;
  readonly now?: Date;
}

export function createTestHostContext(options: TestHostContextOptions = {}): TestHostContext {
  const state = {
    selectedGame: signal<GameId | null>(options.selectedGame ?? null),
    activeTab: signal<string | null>(options.activeTab ?? null),
    theme: signal<Theme>(options.theme ?? 'light'),
    searchQuery: signal<string>(options.searchQuery ?? ''),
    timezone: signal<string>(options.timezone ?? DEFAULT_TIMEZONE),
    // Data fixa por padrão: teste que depende do relógio da máquina passa de
    // manhã e falha à noite.
    now: signal<Date>(options.now ?? new Date('2026-01-01T12:00:00Z')),
  };

  const calls: TestHostContext['calls'] = {
    setActiveTab: [],
    navigate: [],
    reportError: [],
    track: [],
  };

  const context: HostContext = {
    contractVersion: CONTRACT_VERSION,
    state: {
      selectedGame: state.selectedGame.asReadonly(),
      activeTab: state.activeTab.asReadonly(),
      theme: state.theme.asReadonly(),
      searchQuery: state.searchQuery.asReadonly(),
      timezone: state.timezone.asReadonly(),
      now: state.now.asReadonly(),
    },
    actions: {
      setActiveTab: (tabId) => {
        calls.setActiveTab.push(tabId);
        state.activeTab.set(tabId);
      },
      navigate: (commands, extras) => {
        calls.navigate.push({ commands, ...(extras ? { extras } : {}) });
      },
      reportError: (error) => {
        calls.reportError.push(error);
      },
      track: (event) => {
        calls.track.push(event);
      },
    },
  };

  return { context, state, calls };
}
