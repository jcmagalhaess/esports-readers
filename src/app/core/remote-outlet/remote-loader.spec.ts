import { Component, ChangeDetectionStrategy } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router, RouterOutlet, withComponentInputBinding } from '@angular/router';

import { GAMES } from '../../shared/configs/games.config';
import { HostStateService } from '../host-state/host-state.service';
import { REMOTE_TIMEOUT_MS, loadGameRoutes } from './remote-loader';

@Component({
  selector: 'app-shell',
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [RouterOutlet],
  template: '<router-outlet />',
})
class ShellComponent {}

/**
 * A federação não é inicializada no Karma, então `loadRemoteModule` rejeita —
 * que é exatamente o cenário "remote fora do ar" que estes testes cobrem.
 */
describe('loadGameRoutes', () => {
  let fixture: ComponentFixture<ShellComponent>;
  let router: Router;

  const valorant = GAMES[0]!;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ShellComponent],
      providers: [
        provideRouter(
          [
            { path: 'valorant', loadChildren: loadGameRoutes(valorant) },
            { path: 'outro', children: [] },
          ],
          withComponentInputBinding()
        ),
        // loadRemoteModule pendura a promise no Karma; sem encurtar o teto, o
        // próprio Jasmine estoura antes do timeout que estamos testando.
        { provide: REMOTE_TIMEOUT_MS, useValue: 50 },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ShellComponent);
    router = TestBed.inject(Router);
    fixture.detectChanges();
  });

  it('resolve para o fallback em vez de rejeitar a navegação', async () => {
    spyOn(console, 'error');
    spyOn(console, 'warn');

    const ok = await router.navigateByUrl('/valorant/sports');
    fixture.detectChanges();

    // Navegação bem-sucedida é o ponto: se `loadChildren` rejeitasse, o Router
    // abortaria e o usuário ficaria na rota anterior, sem explicação na tela.
    expect(ok).toBeTrue();
    expect(fixture.nativeElement.textContent).toContain('Valorant não pôde ser carregado');
  });

  it('alcança o HostStateService de dentro do loadChildren', async () => {
    spyOn(console, 'error');
    spyOn(console, 'warn');

    // `loadChildren` roda em contexto de injeção — se não rodasse, o `inject()`
    // do loader lançaria NG0203 e a rota do jogo morreria em runtime, sem que
    // nenhum teste de componente percebesse.
    await expectAsync(router.navigateByUrl('/valorant/sports')).toBeResolved();

    expect(TestBed.inject(HostStateService)).toBeTruthy();
  });

  it('mantém o host navegável depois da falha do remote', async () => {
    spyOn(console, 'error');
    spyOn(console, 'warn');

    await router.navigateByUrl('/valorant/sports');
    const saiu = await router.navigateByUrl('/outro');

    // O remote caiu, o shell não: dá para sair do jogo quebrado.
    expect(saiu).toBeTrue();
    expect(router.url).toBe('/outro');
  });

  it('oferece um botão de tentar de novo com nome acessível', async () => {
    spyOn(console, 'error');
    spyOn(console, 'warn');

    await router.navigateByUrl('/valorant/sports');
    fixture.detectChanges();

    const botao = (fixture.nativeElement as HTMLElement).querySelector('button')!;

    expect(botao.getAttribute('aria-label')).toBe('Tentar carregar Valorant novamente');
  });
});
