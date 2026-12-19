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
      'Sports',
      'Live Play',
      'Statistics',
      'Ranking',
      'Compare',
    ]);
  });

  it('mostra o remote ativo no subtítulo, e não o nome do jogo', async () => {
    await router.navigateByUrl('/valorant/sports');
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

  it('sanitiza a busca antes de ela virar estado entregue aos shells', async () => {
    await router.navigateByUrl('/valorant/sports');

    const input = el().querySelector<HTMLInputElement>('#esr-search')!;
    input.value = '  jett‮   reyna  ';
    input.dispatchEvent(new Event('input'));

    await hostState.pendingNavigation;
    fixture.detectChanges();

    // Bidi fora, espaços colapsados — é isto que o shell recebe.
    expect(hostState.searchQuery()).toBe('jett reyna');
  });

  it('corta uma busca gigante antes de publicá-la', async () => {
    await router.navigateByUrl('/valorant/sports');

    const input = el().querySelector<HTMLInputElement>('#esr-search')!;
    input.value = 'a'.repeat(9000);
    input.dispatchEvent(new Event('input'));

    await hostState.pendingNavigation;

    expect(hostState.searchQuery().length).toBe(128);
  });

  it('mostra o termo ativo num badge que limpa a busca', async () => {
    await router.navigateByUrl('/valorant/sports?q=jett');
    fixture.detectChanges();

    const badge = el().querySelector<HTMLButtonElement>('.l-header__search-badge')!;

    expect(badge.textContent!.trim()).toContain('jett');
    expect(badge.getAttribute('aria-label')).toBe('Limpar busca por jett');

    badge.click();
    await hostState.pendingNavigation;
    fixture.detectChanges();

    expect(hostState.searchQuery()).toBe('');
  });
});
