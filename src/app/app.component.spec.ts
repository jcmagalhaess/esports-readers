import { provideHttpClient, withXhr } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Component, ChangeDetectionStrategy } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter, Router } from '@angular/router';
import { AppComponent } from './app.component';
import { HostStateService } from './core/host-state/host-state.service';

@Component({ selector: 'app-stub-page', changeDetection: ChangeDetectionStrategy.Eager, template: '' })
class StubPageComponent {}

describe('AppComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [
        provideRouter([
          { path: 'valorant/schedule', component: StubPageComponent },
          { path: 'rainbow-six', component: StubPageComponent },
        ]),
        provideHttpClient(withXhr()),
        provideHttpClientTesting(),
        provideNoopAnimations(),
      ],
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(AppComponent);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it(`should have the 'esports-readers' title`, () => {
    const fixture = TestBed.createComponent(AppComponent);
    const app = fixture.componentInstance;
    expect(app.title).toEqual('esports-readers');
  });

  it('expõe o micro frontend ativo como prefixo das rotas da topbar', async () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();

    await TestBed.inject(Router).navigateByUrl('/valorant/schedule');
    fixture.detectChanges();

    expect(TestBed.inject(HostStateService).gameRoutePrefix()).toBe('/valorant');
  });

  it('atualiza o prefixo ao trocar de micro frontend', async () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();

    const router = TestBed.inject(Router);
    await router.navigateByUrl('/valorant/schedule');
    fixture.detectChanges();
    await router.navigateByUrl('/rainbow-six');
    fixture.detectChanges();

    const hostState = TestBed.inject(HostStateService);

    expect(hostState.gameRoutePrefix()).toBe('/rainbow-six');
    // O slug da URL e o GameId do contrato não são a mesma string.
    expect(hostState.selectedGame()).toBe('r6');
  });
});
