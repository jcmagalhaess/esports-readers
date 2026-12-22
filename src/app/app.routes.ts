import { Routes } from '@angular/router';
import { loadGameRoutes } from './core/remote-outlet/remote-loader';
import { GAMES } from './shared/configs/games.config';
import { DEFAULT_SECTION } from './shared/configs/sections.config';

export const routes: Routes = [
  { path: '', redirectTo: `/valorant/${ DEFAULT_SECTION.id }`, pathMatch: 'full' },

  /*
   * A seção `sports` virou `events` quando a aba passou a se chamar EVENTOS.
   * Antes das rotas de jogo porque o caminho é mais específico — link antigo
   * e favorito chegam no lugar certo em vez de cair no `coming-soon`.
   */
  ...GAMES.map((game) => ({
    path: `${ game.slug }/sports`,
    redirectTo: `/${ game.slug }/events`,
  })),

  /*
   * Uma rota por jogo, derivada de `GAMES` em vez de escrita à mão: jogo novo
   * entra no registro e passa a rotear sozinho, sem ficar faltando aqui.
   *
   * `loadGameRoutes` nunca rejeita — remote fora do ar ou lento resolve para o
   * fallback. É o que mantém a falha contida no outlet, com header e game rail
   * de pé.
   */
  ...GAMES.map((game) => ({
    path: game.slug,
    loadChildren: loadGameRoutes(game),
  })),

  // Seções e jogos ainda sem micro frontend publicado caem aqui em vez de
  // virar clique morto.
  {
    path: '**',
    loadComponent: () => import('./core/coming-soon/coming-soon.component').then((m) => m.ComingSoonComponent),
  },
];
