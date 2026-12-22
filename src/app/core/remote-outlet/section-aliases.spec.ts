import { Component, ChangeDetectionStrategy } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Route, Router, RouterOutlet, Routes, provideRouter } from '@angular/router';

import { GAMES, gameById } from '../../shared/configs/games.config';
import { sectionAliasesFor } from '../../shared/configs/remote-sections.config';
import { SECTIONS } from '../../shared/configs/sections.config';
import { withSectionAliases } from './remote-loader';

@Component({
  selector: 'app-remote-stub',
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [RouterOutlet],
  template: 'REMOTE<router-outlet />',
})
class RemoteStubComponent {}

@Component({
  selector: 'app-host-stub',
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [RouterOutlet],
  template: '<router-outlet />',
})
class HostStubComponent {}

@Component({ selector: 'app-soon-stub', changeDetection: ChangeDetectionStrategy.Eager, template: 'COMING SOON' })
class ComingSoonStubComponent {}

/**
 * Tabela de rotas do `esr-valorant` publicado (expose `./Valorant`).
 *
 * Transcrita do bundle em produção, inclusive o formato: as seções não estão
 * no topo, e sim dentro de um layout sem segmento próprio. É esse detalhe que
 * decide onde o alias precisa entrar, e é por isso que o fixture o reproduz em
 * vez de achatar.
 *
 * Se o remote renomear as rotas, este é o arquivo que avisa.
 */
const VALORANT_PUBLISHED_ROUTES: Routes = [
  {
    path: '',
    component: RemoteStubComponent,
    children: [
      { path: '', redirectTo: 'schedule', pathMatch: 'full' },
      { path: 'schedule', component: RemoteStubComponent },
      { path: 'live', component: RemoteStubComponent },
      { path: 'stats', component: RemoteStubComponent },
      { path: 'ranking', component: RemoteStubComponent },
      { path: 'event', component: RemoteStubComponent },
      { path: 'event/:id', component: RemoteStubComponent },
      { path: 'compare', component: RemoteStubComponent },
    ],
  },
];

const valorant = gameById('valorant');

/** Caminhos do nível onde a seção do host vira segmento de URL. */
function sectionLevel(routes: Routes): Routes {
  const shell = routes.find((route) => route.path === '' && route.children);

  return shell ? [...routes, ...sectionLevel(shell.children!)] : routes;
}

describe('withSectionAliases', () => {
  const aliased = (): Routes => sectionLevel(withSectionAliases(VALORANT_PUBLISHED_ROUTES, valorant));
  const find = (path: string): Route | undefined => aliased().find((route) => route.path === path);

  it('dá rota a todas as seis seções do host', () => {
    const paths = new Set(aliased().map((route) => route.path));

    // O teste que fecha o bug: sem alias, `events`, `live-play` e
    // `statistics` não aparecem aqui, o Router volta para o catch-all da raiz
    // e a aba vira `coming-soon` com o remote no ar, carregado.
    for (const section of SECTIONS) {
      expect(paths.has(section.id))
        .withContext(`seção sem rota no remote: ${ section.id }`)
        .toBeTrue();
    }
  });

  it('entra no nível certo quando o remote embrulha as seções num layout', () => {
    const topo = withSectionAliases(VALORANT_PUBLISHED_ROUTES, valorant);

    // Aliás no topo não casaria com nada: `/valorant/events` passaria pelo
    // shell do remote e só então procuraria `events` entre os filhos.
    expect(topo.length).toBe(1);
    expect(topo[0]!.children!.some((route) => route.path === 'events')).toBeTrue();
  });

  it('preserva os caminhos originais do remote', () => {
    const paths = aliased().map((route) => route.path);

    // Navegação interna do shell (`event/:id`) não pode quebrar por causa de
    // uma tradução que existe para a URL pública.
    for (const original of VALORANT_PUBLISHED_ROUTES[0]!.children!) {
      expect(paths).toContain(original.path);
    }
  });

  it('clona a rota em vez de redirecionar', () => {
    // Redirect reescreveria a URL para `event`, que não é seção do host:
    // `activeTab` ficaria `null` e a pílula perderia o destaque.
    expect(find('events')!.redirectTo).toBeUndefined();
    expect(find('events')!.component).toBe(RemoteStubComponent);
    expect(find('live-play')!.component).toBe(RemoteStubComponent);
    expect(find('statistics')!.component).toBe(RemoteStubComponent);
  });

  it('traduz também os caminhos filhos da seção', () => {
    expect(find('events/:id')).toBeDefined();
  });

  it('não toca em caminho que apenas começa igual', () => {
    const routes = withSectionAliases([{ path: 'eventual', component: RemoteStubComponent }], valorant);

    expect(routes.map((route) => route.path)).toEqual(['eventual']);
  });

  it('ignora o alias quando o remote já roteia pelo id do host', () => {
    const routes = withSectionAliases(
      [
        { path: 'events', component: RemoteStubComponent },
        { path: 'event', component: RemoteStubComponent },
      ],
      valorant
    );

    // O remote que já fala a língua do host manda: nada é clonado por cima.
    expect(routes.filter((route) => route.path === 'events').length).toBe(1);
  });

  it('devolve o array intacto para remote sem alias registrado', () => {
    const lol = GAMES.find((game) => game.id === 'lol')!;
    const routes: Routes = [{ path: 'ranking', component: RemoteStubComponent }];

    expect(withSectionAliases(routes, lol)).toBe(routes);
  });

  it('não registra alias para seção que não existe no host', () => {
    const ids = new Set(SECTIONS.map((section) => section.id));

    // Alias órfão é código morto silencioso: o clone nunca é gerado e a aba
    // some sem ninguém errar.
    for (const game of GAMES) {
      for (const sectionId of Object.keys(sectionAliasesFor(game.id))) {
        expect(ids.has(sectionId))
          .withContext(`${ game.id }: alias para seção inexistente ${ sectionId }`)
          .toBeTrue();
      }
    }
  });
});

/**
 * O critério de aceite visto de fora: clicar em cada uma das seis pílulas
 * precisa montar o remote.
 *
 * Testado contra um Router de verdade, e não só contra o array de rotas,
 * porque o modo de falha é do Router: rota filha que não casa não erra — ela
 * desiste e deixa o catch-all da raiz responder. Um teste que só inspeciona o
 * array não veria isso.
 */
describe('navegação pelas seis seções do host', () => {
  let fixture: ComponentFixture<HostStubComponent>;
  let router: Router;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HostStubComponent],
      providers: [
        provideRouter([
          {
            path: 'valorant',
            children: withSectionAliases(VALORANT_PUBLISHED_ROUTES, valorant),
          },
          // O mesmo catch-all do `app.routes.ts`, que é onde as abas sem rota
          // correspondente aterrissavam.
          { path: '**', component: ComingSoonStubComponent },
        ]),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(HostStubComponent);
    router = TestBed.inject(Router);
    fixture.detectChanges();
  });

  for (const section of SECTIONS) {
    it(`monta o remote em /valorant/${ section.id }`, async () => {
      await router.navigateByUrl(`/valorant/${ section.id }`);
      fixture.detectChanges();

      const texto = (fixture.nativeElement as HTMLElement).textContent!;

      expect(texto).withContext(`${ section.label } caiu no placeholder`).toContain('REMOTE');
      expect(texto).not.toContain('COMING SOON');
      // A URL fica no vocabulário do host: é dela que saem `activeTab` e o
      // destaque da pílula.
      expect(router.url).toBe(`/valorant/${ section.id }`);
    });
  }
});
