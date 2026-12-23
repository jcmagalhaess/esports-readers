import { provideLocationMocks } from '@angular/common/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { ComingSoonComponent } from './coming-soon.component';

// Espelha o `path: '**'` de `app.routes.ts`. O arquivo de rotas real não pode ser importado
// aqui porque arrasta o `native-federation`, que é ESM-only e o Karma/webpack não parseia.
const WILDCARD_ROUTES = [{ path: '**', component: ComingSoonComponent }];

describe('ComingSoonComponent', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter(WILDCARD_ROUTES), provideLocationMocks()],
    });
  });

  it('should create', async () => {
    const harness = await RouterTestingHarness.create();
    const component = await harness.navigateByUrl('/rainbow-six', ComingSoonComponent);

    expect(component).toBeTruthy();
  });

  it('nomeia o jogo pedido', async () => {
    const harness = await RouterTestingHarness.create();
    const component = await harness.navigateByUrl('/rainbow-six', ComingSoonComponent);

    expect(component.label()).toBe('Rainbow Six');
    expect(harness.routeNativeElement?.textContent).toContain('Rainbow Six');
  });

  it('nomeia jogo e seção quando ambos existem no menu', async () => {
    const harness = await RouterTestingHarness.create();
    const component = await harness.navigateByUrl('/league-of-legends/statistics', ComingSoonComponent);

    // O rótulo vem de `sections.config.ts`, em português; o segmento da URL
    // continua em inglês, porque é endereço.
    expect(component.label()).toBe('Estatísticas de League of Legends');
  });

  it('usa um texto genérico para rotas desconhecidas', async () => {
    const harness = await RouterTestingHarness.create();
    const component = await harness.navigateByUrl('/rota-inexistente', ComingSoonComponent);

    expect(component.label()).toBe('Esta página');
  });
});
