import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { Component, ChangeDetectionStrategy } from '@angular/core';

import { GameRailComponent } from './game-rail.component';
import { HostStateService } from '../host-state/host-state.service';
import { GAMES } from '../../shared/configs/games.config';

@Component({ selector: 'app-stub', changeDetection: ChangeDetectionStrategy.Eager, template: '' })
class StubComponent {}

describe('GameRailComponent', () => {
  let fixture: ComponentFixture<GameRailComponent>;
  let hostState: HostStateService;
  let router: Router;

  const el = (): HTMLElement => fixture.nativeElement;
  const buttons = () =>
    Array.from(el().querySelectorAll<HTMLButtonElement>('.l-rail__item'));

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GameRailComponent],
      providers: [
        provideRouter([
          { path: '', component: StubComponent },
          { path: ':game', component: StubComponent },
          { path: ':game/:section', component: StubComponent },
        ]),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(GameRailComponent);
    hostState = TestBed.inject(HostStateService);
    router = TestBed.inject(Router);
    fixture.detectChanges();
  });

  it('mostra a arte de cada jogo', () => {
    const artes = buttons().map((b) =>
      b.querySelector<HTMLImageElement>('.l-rail__icon')?.getAttribute('src')
    );

    expect(artes).toEqual([
      '/assets/img/valorant.png',
      '/assets/img/league-of-legends.png',
      '/assets/img/cs2.png',
      '/assets/img/rainbow-six.png',
    ]);
  });

  it('cai na sigla quando um jogo não tem arte, em vez de sumir do rail', () => {
    // `icon` é opcional de propósito: um jogo novo entra no rail antes de a
    // arte existir — foi exatamente o que já deixou o CS2 fora do rail.
    // A lista é trocada antes do primeiro `detectChanges`, senão o OnPush
    // nunca reavalia o `@for`.
    const semArte = TestBed.createComponent(GameRailComponent);
    Object.assign(semArte.componentInstance, { games: [{ ...GAMES[2]!, icon: undefined }] });
    semArte.detectChanges();

    const raiz: HTMLElement = semArte.nativeElement;

    expect(raiz.querySelectorAll('.l-rail__item').length).toBe(1);
    expect(raiz.querySelector('.l-rail__icon')).toBeNull();
    expect(raiz.querySelector('.l-rail__short')!.textContent!.trim()).toBe('CS2');
  });

  it('não dá a arte ao leitor de tela: o nome do jogo já está no botão', () => {
    for (const img of Array.from(el().querySelectorAll<HTMLImageElement>('.l-rail__icon'))) {
      expect(img.getAttribute('alt')).toBe('');
    }
  });

  it('dá nome acessível a cada botão, porque a sigla sozinha não se explica', () => {
    const labels = buttons().map((b) => b.getAttribute('aria-label'));

    expect(labels).toEqual([
      'Valorant',
      'League of Legends',
      'Counter-Strike 2',
      'Rainbow Six',
    ]);
  });

  it('marca o jogo ativo com aria-current', async () => {
    await router.navigateByUrl('/cs2/ranking');
    fixture.detectChanges();

    const current = buttons().filter((b) => b.getAttribute('aria-current') === 'page');

    expect(current.length).toBe(1);
    expect(current[0]!.getAttribute('aria-label')).toBe('Counter-Strike 2');
  });

  it('troca de jogo preservando a seção e descartando a busca do shell anterior', async () => {
    await router.navigateByUrl('/valorant/ranking?q=jett');
    expect(hostState.searchQuery()).toBe('jett');

    hostState.selectGame('cs2');
    await hostState.pendingNavigation;

    // Seção fica (é do host); busca vai embora (era do shell anterior).
    expect(router.url).toBe('/cs2/ranking');
    expect(hostState.searchQuery()).toBe('');
  });

  it('fecha o drawer ao escolher um jogo', async () => {
    hostState.openRail();
    expect(hostState.railOpen()).toBeTrue();

    hostState.selectGame('r6');
    await hostState.pendingNavigation;

    expect(hostState.railOpen()).toBeFalse();
  });

  it('fecha o drawer com Escape', () => {
    hostState.openRail();
    fixture.detectChanges();

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();

    expect(hostState.railOpen()).toBeFalse();
  });

  it('fecha o drawer ao clicar no backdrop', () => {
    hostState.openRail();
    fixture.detectChanges();

    el().querySelector<HTMLElement>('.l-rail__backdrop')!.click();
    fixture.detectChanges();

    expect(hostState.railOpen()).toBeFalse();
  });

  it('prende o Tab dentro do drawer aberto', () => {
    hostState.openRail();
    fixture.detectChanges();

    // Todos os focáveis do painel, não só os jogos: o botão de fechar faz
    // parte do ciclo. Filtrado por visibilidade porque ele some no desktop.
    const focaveis = Array.from(el().querySelectorAll<HTMLButtonElement>('button')).filter(
      (b) => b.offsetWidth > 0 || b.offsetHeight > 0
    );
    const primeiro = focaveis[0]!;
    const ultimo = focaveis[focaveis.length - 1]!;

    ultimo.focus();

    const event = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
    ultimo.dispatchEvent(event);

    // Sem o ciclo, o foco sairia para o conteúdo atrás do overlay — coberto na
    // tela e alcançável pelo teclado.
    expect(event.defaultPrevented).toBeTrue();
    expect(document.activeElement).toBe(primeiro);
  });
});
