import { ApplicationConfig, ErrorHandler, inject, provideZoneChangeDetection } from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';

import { provideHttpClient, withXhr } from '@angular/common/http';
import { ESR_HOST_CONTEXT } from '@esr/host-contract';
import { routes } from './app.routes';
import { HostStateService } from './core/host-state/host-state.service';

/**
 * Último anteparo do host.
 *
 * Um erro que escape de dentro de um remote não pode derrubar o shell inteiro
 * — header e game rail precisam continuar navegáveis para o usuário conseguir
 * sair do jogo quebrado. Registrar e seguir é o comportamento certo aqui;
 * relançar mataria a aplicação.
 */
class HostErrorHandler implements ErrorHandler {
  handleError(error: unknown): void {
    console.error('[esr][host] erro não tratado', error);
  }
}

export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    // `withComponentInputBinding` é o que liga o `data` das rotas de fallback
    // às `input()` do RemoteFallbackComponent.
    provideRouter(routes, withComponentInputBinding()),
    provideHttpClient(withXhr()),
    { provide: ErrorHandler, useClass: HostErrorHandler },
    // O token precisa estar no root injector: é por ele que o `inject()` de um
    // remote, carregado em runtime de outra origem, alcança o estado do host.
    {
      provide: ESR_HOST_CONTEXT,
      useFactory: () => inject(HostStateService).asContext(),
    },
  ],
};
