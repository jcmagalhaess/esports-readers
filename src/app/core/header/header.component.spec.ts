import { provideHttpClient, withXhr } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter, Router } from '@angular/router';

import { HeaderComponent } from './header.component';
import { HostStateService } from '../host-state/host-state.service';

@Component({ selector: 'app-stub', changeDetection: ChangeDetectionStrategy.Eager, template: '' })
class StubComponent {}

describe('HeaderComponent', () => {
  let fixture: ComponentFixture<HeaderComponent>;
  let hostState: HostStateService;
  let router: Router;
  let httpMock: HttpTestingController;

  const el = (): HTMLElement => fixture.nativeElement;

  beforeEach(async () => {
    localStorage.removeItem('esr.theme');
    document.documentElement.classList.remove('dark');

    await TestBed.configureTestingModule({
      imports: [HeaderComponent],
      providers: [
        provideRouter([
          { path: '', component: StubComponent },
          { path: ':game', component: StubComponent },
          { path: ':game/:section', component: StubComponent },
        ]),
        provideHttpClient(withXhr()),
        provideHttpClientTesting(),
        provideNoopAnimations(),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(HeaderComponent);
    hostState = TestBed.inject(HostStateService);
    router = TestBed.inject(Router);
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => {
    // O seletor de fuso dispara as chamadas da timeapi; o header não é o
    // assunto deste teste, então elas são absorvidas aqui.
    httpMock.match(() => true).forEach((req) => req.flush([]));
    localStorage.removeItem('esr.theme');
    document.documentElement.classList.remove('dark');
  });

  it('publica as seis seções na navegação', () => {
    const labels = Array.from(el().querySelectorAll('.l-header__nav-item')).map((a) =>
      a.textContent!.trim()
    );

    expect(labels).toEqual([
      'Schedule',
      'Eventos',
      'Live Play',
      'Statistics',
      'Ranking',
      'Compare',
    ]);
  });

  it('mostra o remote ativo no subtítulo, e não o nome do jogo', async () => {
    await router.navigateByUrl('/valorant/events');
    fixture.detectChanges();

    // Saber qual bundle está montado é o que torna um bug reportável.
    expect(el().querySelector('.l-header__subtitle')!.textContent!.trim()).toBe('esr-valorant');
  });

  it('prefixa as seções com o jogo ativo', async () => {
    await router.navigateByUrl('/rainbow-six/schedule');
    fixture.detectChanges();

    const first = el().querySelector<HTMLAnchorElement>('.l-header__nav-item')!;

    expect(first.getAttribute('href')).toBe('/rainbow-six/schedule');
  });

  it('dá aria-label a todos os botões do header', () => {
    const botoes = Array.from(el().querySelectorAll<HTMLButtonElement>('button'));

    expect(botoes.length).toBeGreaterThan(0);
    for (const botao of botoes) {
      expect(botao.getAttribute('aria-label'))
        .withContext(`botão sem aria-label: ${ botao.className }`)
        .toBeTruthy();
    }
  });

  it('alterna o tema e reflete o estado em aria-pressed', () => {
    const toggle = el().querySelector<HTMLButtonElement>('.l-header__icon-button')!;

    expect(toggle.getAttribute('aria-pressed')).toBe('false');

    toggle.click();
    fixture.detectChanges();

    expect(hostState.theme()).toBe('dark');
    expect(toggle.getAttribute('aria-pressed')).toBe('true');
    expect(document.documentElement.classList.contains('dark')).toBeTrue();
  });

  it('expõe o estado do drawer no botão de menu', () => {
    const menu = el().querySelector<HTMLButtonElement>('.l-header__menu')!;

    expect(menu.getAttribute('aria-expanded')).toBe('false');
    expect(menu.getAttribute('aria-controls')).toBe('game-rail');

    menu.click();
    fixture.detectChanges();

    expect(menu.getAttribute('aria-expanded')).toBe('true');
  });

  it('não publica busca própria: a busca é escopada ao jogo, e é do shell', async () => {
    await router.navigateByUrl('/valorant/events?q=jett');
    fixture.detectChanges();

    // Duas caixas de busca idênticas na mesma tela, com escopos diferentes e
    // nenhuma pista de qual é qual — por isso o host não tem a dele.
    expect(el().querySelector('input[type="search"]')).toBeNull();
    // O `q` da URL segue alimentando o estado entregue ao shell.
    expect(hostState.searchQuery()).toBe('jett');
  });

  it('mantém marca, seções e ferramentas na mesma barra', () => {
    const bar = el().querySelector('.l-header__bar')!;
    const filhos = Array.from(bar.children);

    // Uma linha só no desktop: a nav é irmã dos dois lados, e não uma segunda
    // faixa do header. A ordem importa — é ela que centraliza a nav.
    expect(filhos.map((c) => c.className.split(' ')[0])).toEqual([
      'l-header__side',
      'l-header__nav',
      'l-header__side',
    ]);
    expect(filhos[0]!.querySelector('.l-header__brand')).toBeTruthy();
    expect(filhos[2]!.querySelector('app-timezone-select')).toBeTruthy();
  });

  it('dá ao relógio o gancho que o esconde nas telas estreitas', () => {
    const clock = el().querySelector('app-timezone-select')!;

    // O corte é por CSS (`max-width: 639px`), que teste unitário não enxerga —
    // mas a classe que ele mira, sim. Sem ela a regra vira letra morta e o
    // relógio volta a espremer menu, marca e tema no celular, sem nada falhar.
    expect(clock.classList.contains('l-header__clock')).toBeTrue();
  });

  it('aponta o botão de menu para a game rail', () => {
    const menu = el().querySelector<HTMLButtonElement>('.l-header__menu')!;
    const rail = document.createElement('div');

    // `aria-controls` tem que casar com o `id` real da rail: é o que deixa o
    // leitor de tela saltar do botão para o painel que ele abre.
    rail.id = 'game-rail';

    expect(menu.getAttribute('aria-controls')).toBe(rail.id);
  });

  it('dá um ícone decorativo a cada seção', () => {
    const itens = Array.from(el().querySelectorAll('.l-header__nav-item'));

    expect(itens.length).toBe(6);
    for (const item of itens) {
      const icone = item.querySelector('i')!;

      // Decorativo: o rótulo ao lado já nomeia a seção, e o aria-label do link
      // já carrega a descrição longa.
      expect(icone).withContext(`seção sem ícone: ${ item.textContent?.trim() }`).toBeTruthy();
      expect(icone.getAttribute('aria-hidden')).toBe('true');
      expect(icone.className).toContain('fa-');
    }
  });
});
