import { Component, ChangeDetectionStrategy, inject } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { ESR_HOST_CONTEXT, type RemoteManifest } from '@esr/host-contract';
import { HostStateService } from './host-state.service';

@Component({ selector: 'app-stub', changeDetection: ChangeDetectionStrategy.Eager, template: '' })
class StubComponent {}

const VALORANT_MANIFEST: RemoteManifest = {
  id: 'valorant',
  contractVersion: 1,
  title: 'Valorant',
  // Ids reais de seções do host: o manifesto declara quais delas este remote
  // implementa, e `compare` ficou de fora de propósito.
  tabs: [
    { id: 'ranking', label: 'Ranking' },
    { id: 'statistics', label: 'Statistics' },
  ],
};

describe('HostStateService', () => {
  let service: HostStateService;
  let router: Router;

  beforeEach(() => {
    localStorage.removeItem('esr.theme');
    document.documentElement.classList.remove('dark');

    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: '', component: StubComponent },
          { path: 'valorant', component: StubComponent },
          { path: 'valorant/:tab', component: StubComponent },
          { path: 'league-of-legends', component: StubComponent },
          { path: 'rainbow-six/:tab', component: StubComponent },
          { path: 'cs2', component: StubComponent },
          { path: '**', component: StubComponent },
        ]),
        // Mesma fiação do app.config.ts: o teste do contrato tem que passar
        // pelo token, não pelo serviço, senão não cobre o que o remote enxerga.
        { provide: ESR_HOST_CONTEXT, useFactory: () => inject(HostStateService).asContext() },
      ],
    });

    service = TestBed.inject(HostStateService);
    router = TestBed.inject(Router);
  });

  afterEach(() => {
    localStorage.removeItem('esr.theme');
    document.documentElement.classList.remove('dark');
  });

  describe('estado derivado da URL', () => {
    it('traduz o slug da URL no GameId do contrato', async () => {
      await router.navigateByUrl('/league-of-legends');

      // O slug existe por causa do asset e da URL pública; o contrato usa `lol`.
      expect(service.selectedGame()).toBe('lol');
      expect(service.gameRoutePrefix()).toBe('/league-of-legends');
    });

    it('não elege jogo para um slug desconhecido', async () => {
      await router.navigateByUrl('/dota');

      expect(service.selectedGame()).toBeNull();
      expect(service.gameRoutePrefix()).toBe('');
    });

    it('reconstrói o estado a partir de um deep link, sem passo intermediário', async () => {
      service.registerManifest(VALORANT_MANIFEST);

      await router.navigateByUrl('/valorant/ranking?q=jett');

      expect(service.selectedGame()).toBe('valorant');
      expect(service.activeTab()).toBe('ranking');
      expect(service.searchQuery()).toBe('jett');
    });

    it('normaliza a busca que vem da barra de endereço, não só a que vem da UI', async () => {
      await router.navigateByUrl(`/valorant?q=${ encodeURIComponent('  jett   reyna  ') }`);

      expect(service.searchQuery()).toBe('jett reyna');
    });

    it('corta uma busca gigante vinda da URL', async () => {
      await router.navigateByUrl(`/valorant?q=${ 'a'.repeat(5000) }`);

      expect(service.searchQuery().length).toBe(128);
    });

    it('publica a busca na URL, para que o reload reconstrua a tela', async () => {
      await router.navigateByUrl('/valorant');

      service.setSearchQuery('  jett  ');
      await service.pendingNavigation;

      expect(router.url).toContain('q=jett');
      expect(service.searchQuery()).toBe('jett');
    });
  });

  describe('activeTab', () => {
    it('vale sem depender do manifesto, porque a seção é do host', async () => {
      await router.navigateByUrl('/valorant/ranking');

      // A barra superior existe antes de qualquer remote carregar e continua
      // utilizável se ele cair. Se `activeTab` dependesse do manifesto, a
      // navegação inteira ficaria refém de uma carga de rede.
      expect(service.activeTab()).toBe('ranking');
    });

    it('recusa um segmento que não é uma seção do host', async () => {
      await router.navigateByUrl('/valorant/inventado');

      expect(service.activeTab()).toBeNull();
    });

    it('não sabe se o remote implementa a seção até o manifesto chegar', async () => {
      await router.navigateByUrl('/valorant/ranking');

      // `null` é um terceiro estado, distinto de `false`: separa "o remote não
      // respondeu" de "este jogo não tem esta seção" — telas diferentes.
      expect(service.activeSectionSupported()).toBeNull();

      service.registerManifest(VALORANT_MANIFEST);

      expect(service.activeSectionSupported()).toBeTrue();
    });

    it('marca como não suportada a seção que o manifesto não declara', async () => {
      await router.navigateByUrl('/valorant/compare');
      service.registerManifest(VALORANT_MANIFEST);

      expect(service.activeTab()).toBe('compare');
      expect(service.activeSectionSupported()).toBeFalse();
    });
  });

  describe('ações expostas ao remote', () => {
    beforeEach(async () => {
      service.registerManifest(VALORANT_MANIFEST);
      await router.navigateByUrl('/valorant');
    });

    it('navega para uma seção conhecida', async () => {
      service.setActiveTab('ranking');
      await service.pendingNavigation;

      expect(router.url).toBe('/valorant/ranking');
    });

    it('recusa uma seção inexistente, sem navegar e sem lançar', async () => {
      const warn = spyOn(console, 'warn');

      expect(() => service.setActiveTab('admin')).not.toThrow();

      expect(router.url).toBe('/valorant');
      expect(warn).toHaveBeenCalled();
    });

    it('recusa navegação com traversal', async () => {
      spyOn(console, 'warn');

      service.navigate(['..', '..', 'admin']);

      expect(router.url).toBe('/valorant');
    });

    it('recusa caminho absoluto e URL externa', () => {
      spyOn(console, 'warn');

      service.navigate(['/admin']);
      service.navigate(['https://evil.example']);
      service.navigate(['javascript:alert(1)']);

      expect(router.url).toBe('/valorant');
    });

    it('recusa mais segmentos do que o limite', () => {
      spyOn(console, 'warn');

      service.navigate(Array.from({ length: 9 }, (_, i) => `s${ i }`));

      expect(router.url).toBe('/valorant');
    });

    it('prefixa a navegação com o jogo ativo, para o remote não sair de si mesmo', async () => {
      service.navigate(['matches', 'detail']);
      await service.pendingNavigation;

      expect(router.url).toBe('/valorant/matches/detail');
    });

    it('trunca a mensagem de erro reportada pelo remote', () => {
      const error = spyOn(console, 'error');

      service.reportError({ scope: 'match-list', message: 'x'.repeat(5000) });

      const logged = error.calls.mostRecent().args[0] as string;

      expect(logged.length).toBeLessThan(600);
      expect(logged).toContain('match-list');
    });

    it('não deixa o remote injetar marcação no rótulo de escopo do log', () => {
      const error = spyOn(console, 'error');

      service.reportError({ scope: '<script>x</script>', message: 'falhou' });

      expect(error.calls.mostRecent().args[0] as string).toContain('remote:desconhecido');
    });
  });

  describe('contexto entregue ao remote', () => {
    it('expõe signals somente leitura', async () => {
      await router.navigateByUrl('/valorant');

      const context = TestBed.inject(ESR_HOST_CONTEXT);

      expect(context.state.selectedGame()).toBe('valorant');
      // `set` existiria num WritableSignal. Se aparecer aqui, um remote
      // escreve direto no estado do host.
      expect('set' in context.state.selectedGame).toBeFalse();
      expect('set' in context.state.theme).toBeFalse();
      expect('set' in context.state.now).toBeFalse();
    });

    it('congela actions, para o remote não trocar um método por outro', () => {
      const context = TestBed.inject(ESR_HOST_CONTEXT);
      const original = context.actions.navigate;

      try {
        (context.actions as { navigate: unknown }).navigate = () => undefined;
      } catch {
        // Em strict mode a atribuição lança; os dois desfechos são aceitáveis.
      }

      expect(context.actions.navigate).toBe(original);
    });

    it('declara a mesma versão de contrato que o pacote', () => {
      expect(TestBed.inject(ESR_HOST_CONTEXT).contractVersion).toBe(1);
    });
  });

  describe('relógio', () => {
    it('usa America/Fortaleza por padrão', () => {
      expect(service.timezone()).toBe('America/Fortaleza');
      expect(service.usingDeviceClock()).toBeTrue();
    });

    it('recusa fuso desconhecido em vez de adotá-lo', () => {
      spyOn(console, 'warn');

      service.setTimezone('Mars/Olympus_Mons');

      expect(service.timezone()).toBe('America/Fortaleza');
    });

    it('converte a hora para o fuso escolhido', () => {
      service.setTimezone('Asia/Tokyo');

      const tokyoHour = Number(
        new Intl.DateTimeFormat('en-US', {
          timeZone: 'Asia/Tokyo',
          hourCycle: 'h23',
          hour: '2-digit',
        }).format(new Date())
      );

      expect(service.now().getHours()).toBe(tokyoHour);
    });

    it('aplica o desvio de uma fonte confiável e desliga o aviso', () => {
      const umaHoraAdiante = new Date(Date.now() + 3600_000);

      service.syncClock(umaHoraAdiante);

      expect(service.usingDeviceClock()).toBeFalse();

      const antes = service.now();
      service.fallbackToDeviceClock();
      const depois = service.now();

      // Uma hora de desvio tem que aparecer na hora exibida.
      expect(antes.getHours()).not.toBe(depois.getHours());
      expect(service.usingDeviceClock()).toBeTrue();
    });

    it('ignora hora de referência inválida', () => {
      spyOn(console, 'warn');

      service.syncClock(new Date('não é data'));

      expect(service.usingDeviceClock()).toBeTrue();
    });
  });

  describe('tema', () => {
    it('aplica a classe no elemento raiz e persiste a escolha', () => {
      service.setTheme('dark');
      TestBed.tick();

      expect(document.documentElement.classList.contains('dark')).toBeTrue();
      expect(localStorage.getItem('esr.theme')).toBe('dark');

      service.toggleTheme();
      TestBed.tick();

      expect(document.documentElement.classList.contains('dark')).toBeFalse();
      expect(localStorage.getItem('esr.theme')).toBe('light');
    });
  });
});
