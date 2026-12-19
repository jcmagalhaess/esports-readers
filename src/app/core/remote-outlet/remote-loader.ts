import { loadRemoteModule } from '@angular-architects/native-federation';
import { InjectionToken, inject } from '@angular/core';
import { Routes } from '@angular/router';
import { describeRejection, parseRemoteManifest } from '@esr/host-contract';
import { type GameRoute } from '../../shared/configs/games.config';
import { HostStateService } from '../host-state/host-state.service';
import { RemoteFallbackComponent, type RemoteFailure } from './remote-fallback.component';

/**
 * Teto de espera por um remote.
 *
 * Não é precaução teórica: `loadRemoteModule` **pendura** a promise quando não
 * consegue resolver o remote — não rejeita. Sem este teto o `loadChildren`
 * nunca assenta e a navegação fica presa para sempre, que é o pior dos
 * estados, porque parece que está carregando.
 *
 * Token, e não constante, para que teste possa encurtá-lo: com 10s fixos
 * qualquer teste do caminho triste estoura antes do próprio timeout.
 */
export const REMOTE_TIMEOUT_MS = new InjectionToken<number>('REMOTE_TIMEOUT_MS', {
  providedIn: 'root',
  factory: () => 10_000,
});

/**
 * Carrega as rotas de um jogo, com degradação no lugar de tela branca.
 *
 * É o equivalente angular ao par `Suspense` + Error Boundary: o estado de
 * carregamento é o do próprio Router, e a "boundary" é esta função devolver
 * rotas que renderizam o fallback em vez de propagar a rejeição. Como a falha
 * vira uma rota normal, ela fica contida no `<router-outlet>` — header, game
 * rail e sidebar seguem montados.
 */
export function loadGameRoutes(game: GameRoute): () => Promise<Routes> {
  return async () => {
    // `loadChildren` roda em contexto de injeção, então dá para alcançar o
    // estado do host sem passar o injector à mão.
    const hostState = inject(HostStateService);
    const timeoutMs = inject(REMOTE_TIMEOUT_MS);

    void loadManifest(game, hostState, timeoutMs);

    try {
      const mod = await withTimeout(
        loadRemoteModule<{ routes: Routes }>(game.remoteName, `./${ game.exposeName }`),
        timeoutMs
      );

      if (!mod?.routes || !Array.isArray(mod.routes)) {
        return fallbackRoutes(game, 'invalid', 'o remote não expôs um array de rotas');
      }

      return mod.routes;
    } catch (error) {
      const reason: RemoteFailure = error instanceof RemoteTimeoutError ? 'timeout' : 'offline';

      console.error(`[esr][host] falha ao carregar ${ game.remoteName }`, error);

      return fallbackRoutes(game, reason, null);
    }
  };
}

/**
 * Busca o `./manifest` sem bloquear a renderização do jogo.
 *
 * O contrato declara este expose obrigatório, mas o host **não** recusa um
 * remote que não o tenha: o manifesto aqui é informativo — diz quais seções o
 * jogo implementa — e derrubar um jogo que funciona por causa de metadado
 * ausente seria pior do que a informação que falta. O `esr-valorant` publicado
 * hoje ainda não expõe `./manifest`, e precisa continuar abrindo.
 *
 * Por isso é `void`: a falha vira aviso, não rejeição.
 */
async function loadManifest(
  game: GameRoute,
  hostState: HostStateService,
  timeoutMs: number
): Promise<void> {
  try {
    const mod = await withTimeout(
      loadRemoteModule<{ manifest: unknown }>(game.remoteName, './manifest'),
      timeoutMs
    );

    const result = parseRemoteManifest(mod?.manifest, game.id);

    if (!result.ok) {
      console.warn(
        `[esr][host] manifesto de ${ game.remoteName } recusado: ${ describeRejection(result.reason) }`
      );
      return;
    }

    hostState.registerManifest(result.manifest);
  } catch {
    console.warn(
      `[esr][host] ${ game.remoteName } não expõe './manifest' (exigido pelo contrato). ` +
        'O jogo abre, mas o host não sabe quais seções ele implementa.'
    );
  }
}

function fallbackRoutes(game: GameRoute, reason: RemoteFailure, detail: string | null): Routes {
  return [
    {
      path: '**',
      component: RemoteFallbackComponent,
      // Ligado às `input()` do componente por `withComponentInputBinding()`.
      data: { gameLabel: game.label, reason, detail },
    },
  ];
}

class RemoteTimeoutError extends Error {
  constructor(ms: number) {
    super(`remote não respondeu em ${ ms }ms`);
    this.name = 'RemoteTimeoutError';
  }
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new RemoteTimeoutError(ms)), ms);

    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      }
    );
  });
}
