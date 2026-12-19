import { DOCUMENT } from '@angular/common';
import {
  DestroyRef,
  Injectable,
  NgZone,
  type Signal,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, PRIMARY_OUTLET, Router } from '@angular/router';
import { filter, startWith } from 'rxjs';
import {
  type AnalyticsEvent,
  CONTRACT_VERSION,
  DEFAULT_TIMEZONE,
  type GameId,
  type HostContext,
  LIMITS,
  type NavigateExtras,
  type RemoteError,
  type RemoteManifest,
  type Theme,
  isSafeRouteSegment,
  isSafeText,
  normalizeSearchQuery,
} from '@esr/host-contract';
import { type GameRoute, gameById, gameBySlug } from '../../shared/configs/games.config';
import { DEFAULT_SECTION, type Section, sectionById } from '../../shared/configs/sections.config';
import { isValidTimezone, zonedTime } from '../clock/zoned-time';

const THEME_STORAGE_KEY = 'esr.theme';
const SEARCH_QUERY_PARAM = 'q';
const CLOCK_INTERVAL_MS = 1000;

/**
 * Dono único do estado global do host.
 *
 * O que entra aqui é o que o contrato expõe ao remote (`HostState`) mais o que
 * só o host precisa saber (skew do relógio, manifestos validados, drawer). Para
 * fora tudo sai como `Signal<T>` somente leitura: `asContext()` é o que vai
 * para o `ESR_HOST_CONTEXT`, e um remote que recebesse um `WritableSignal`
 * passaria a escrever na URL e no tema dos outros três.
 *
 * A **URL é a fonte da verdade** de `selectedGame`, `activeTab` e
 * `searchQuery`. Nenhum desses é setado direto: muda-se a rota, e o estado é
 * recalculado a partir dela. É o que faz deep link e reload reconstruírem a
 * mesma tela.
 */
@Injectable({ providedIn: 'root' })
export class HostStateService {
  private readonly _router = inject(Router);
  private readonly _zone = inject(NgZone);
  private readonly _destroyRef = inject(DestroyRef);
  private readonly _document = inject(DOCUMENT);

  private readonly _selectedGame = signal<GameId | null>(null);
  /** Segundo segmento cru da URL, antes de validar contra as seções do host. */
  private readonly _sectionSegment = signal<string | null>(null);
  private readonly _searchQuery = signal<string>('');
  private readonly _timezone = signal<string>(DEFAULT_TIMEZONE);
  private readonly _theme = signal<Theme>('light');
  private readonly _railOpen = signal<boolean>(false);

  /** Instante real, atualizado pelo tick. Separado do fuso de propósito. */
  private readonly _instant = signal<number>(Date.now());

  /**
   * Diferença entre o relógio do dispositivo e uma fonte confiável.
   *
   * Sem isto, um dispositivo com a hora errada mostraria a hora errada sob o
   * rótulo do fuso certo — errado sem parecer errado.
   */
  private readonly _clockSkewMs = signal<number>(0);
  private readonly _usingDeviceClock = signal<boolean>(true);

  private readonly _manifests = signal<ReadonlyMap<GameId, RemoteManifest>>(new Map());

  private _pendingNavigation: Promise<boolean> = Promise.resolve(true);

  readonly selectedGame: Signal<GameId | null> = this._selectedGame.asReadonly();
  readonly searchQuery: Signal<string> = this._searchQuery.asReadonly();
  readonly timezone: Signal<string> = this._timezone.asReadonly();
  readonly theme: Signal<Theme> = this._theme.asReadonly();
  readonly railOpen: Signal<boolean> = this._railOpen.asReadonly();
  /** Verdadeiro quando a hora vem do relógio do dispositivo, não de fonte confiável. */
  readonly usingDeviceClock: Signal<boolean> = this._usingDeviceClock.asReadonly();

  /** Jogo ativo com slug, sigla e nome do remote. `null` fora de um jogo. */
  readonly activeGame: Signal<GameRoute | null> = computed(() => {
    const id = this._selectedGame();

    return id ? gameById(id) : null;
  });

  /**
   * Seção ativa, validada contra as seções **do host**.
   *
   * Contra o host, e não contra o `manifest.tabs` do remote, porque a barra
   * superior existe antes de qualquer remote carregar e continua utilizável se
   * o remote cair. Se dependesse do manifesto, a navegação inteira ficaria
   * refém de uma carga de rede.
   */
  readonly activeSection: Signal<Section | null> = computed(() =>
    sectionById(this._sectionSegment() ?? undefined)
  );

  readonly activeTab: Signal<string | null> = computed(() => this.activeSection()?.id ?? null);

  /**
   * Se o remote ativo declara implementar a seção ativa.
   *
   * `null` enquanto o manifesto não chegou. É o que separa "este jogo não tem
   * esta seção" de "o remote ainda não respondeu" — duas telas diferentes.
   */
  readonly activeSectionSupported: Signal<boolean | null> = computed(() => {
    const game = this._selectedGame();
    const section = this.activeSection();

    if (!game || !section) return null;

    const manifest = this._manifests().get(game);

    if (!manifest) return null;

    return manifest.tabs.some((tab) => tab.id === section.id);
  });

  /** Relógio do host, no fuso selecionado. Fonte única da federação. */
  readonly now: Signal<Date> = computed(() =>
    zonedTime(this._timezone(), new Date(this._instant() + this._clockSkewMs()))
  );

  /**
   * Sigla do fuso ativo — `BRT` para `America/Fortaleza`.
   *
   * Vem do ICU em `pt-BR`, que devolve a sigla brasileira de verdade; em
   * `en-US` a mesma chamada devolveria `GMT-3`. Derivar em vez de tabelar
   * mantém a sigla certa para os outros ~400 fusos do seletor.
   */
  readonly timezoneAbbreviation: Signal<string> = computed(() => {
    const zone = this._timezone();

    try {
      const parts = new Intl.DateTimeFormat('pt-BR', {
        timeZone: zone,
        timeZoneName: 'short',
      }).formatToParts(new Date(this._instant()));

      return parts.find((part) => part.type === 'timeZoneName')?.value ?? '';
    } catch {
      return '';
    }
  });

  /** Prefixo de rota do jogo ativo (ex.: `/valorant`), ou `''` fora de um jogo. */
  readonly gameRoutePrefix: Signal<string> = computed(() => {
    const game = this.activeGame();

    return game ? `/${ game.slug }` : '';
  });

  /**
   * Última navegação disparada pelo host.
   *
   * Existe porque as ações do contrato são `void` — o remote não espera por
   * navegação — mas um teste precisa de um ponto determinístico para aguardar.
   * Sem isso, só sobra dormir e torcer.
   */
  get pendingNavigation(): Promise<boolean> {
    return this._pendingNavigation;
  }

  constructor() {
    this._theme.set(this.readStoredTheme());
    this.watchUrl();
    this.startClock();

    effect(() => this.applyTheme(this._theme()));
  }

  // --- Contrato -------------------------------------------------------------

  /**
   * Vista do estado entregue ao remote.
   *
   * Montada uma vez e congelada: o objeto atravessa a fronteira da federação, e
   * um remote não deve conseguir trocar um método de `actions` por outro.
   */
  asContext(): HostContext {
    return Object.freeze({
      contractVersion: CONTRACT_VERSION,
      state: Object.freeze({
        selectedGame: this.selectedGame,
        activeTab: this.activeTab,
        theme: this.theme,
        searchQuery: this.searchQuery,
        timezone: this.timezone,
        now: this.now,
      }),
      actions: Object.freeze({
        setActiveTab: (tabId: string) => this.setActiveTab(tabId),
        navigate: (commands: readonly string[], extras?: NavigateExtras) =>
          this.navigate(commands, extras),
        reportError: (error: RemoteError) => this.reportError(error),
        track: (event: AnalyticsEvent) => this.track(event),
      }),
    });
  }

  /** Registra um manifesto **já validado** por `parseRemoteManifest`. */
  registerManifest(manifest: RemoteManifest): void {
    const next = new Map(this._manifests());
    next.set(manifest.id, manifest);
    this._manifests.set(next);
  }

  manifestFor(game: GameId): RemoteManifest | null {
    return this._manifests().get(game) ?? null;
  }

  // --- Ações expostas ao remote --------------------------------------------

  /**
   * Toda entrada aqui vem de outro bundle, construído em outro repositório.
   * Recusa silenciosa, não exceção: um remote malcomportado não derruba o host.
   */
  setActiveTab(tabId: string): void {
    const game = this.activeGame();

    if (!game) return this.refuse('setActiveTab fora de um jogo');

    if (!sectionById(tabId)) return this.refuse(`seção desconhecida: ${ tabId }`);

    this._pendingNavigation = this._router.navigate([game.slug, tabId]);
  }

  navigate(commands: readonly string[], extras?: NavigateExtras): void {
    const game = this.activeGame();

    if (!game) return this.refuse('navigate fora de um jogo');

    if (commands.length === 0 || commands.length > LIMITS.maxNavigateSegments) {
      return this.refuse('navigate com número de segmentos fora do limite');
    }

    // Cada segmento precisa ser seguro por si: é isto que recusa `..`, caminho
    // absoluto, `javascript:` e URL externa, sem precisar de lista de bloqueio.
    if (!commands.every((command) => isSafeRouteSegment(command, LIMITS.routeSegmentMaxLength))) {
      return this.refuse('navigate com segmento de rota inválido');
    }

    this._pendingNavigation = this._router.navigate([game.slug, ...commands], {
      ...(extras?.queryParams ? { queryParams: extras.queryParams } : {}),
      ...(extras?.replaceUrl ? { replaceUrl: true } : {}),
    });
  }

  reportError(error: RemoteError): void {
    const scope = isSafeText(error?.scope, LIMITS.errorScopeMaxLength)
      ? error.scope.trim()
      : 'desconhecido';

    const message = String(error?.message ?? '').slice(0, LIMITS.errorMessageMaxLength);

    console.error(`[esr][remote:${ scope }] ${ message }`, error?.cause);
  }

  track(event: AnalyticsEvent): void {
    if (!isSafeText(event?.name, LIMITS.tabLabelMaxLength)) {
      return this.refuse('track com nome de evento inválido');
    }

    const entries = Object.entries(event.payload ?? {}).slice(0, LIMITS.maxTrackPayloadKeys);

    // Ainda não há destino de analytics. O evento é validado e descartado de
    // propósito, para que o contrato já valha quando o destino existir.
    console.debug(`[esr][track] ${ event.name.trim() }`, Object.fromEntries(entries));
  }

  // --- Ações do próprio host -----------------------------------------------

  /**
   * Troca o jogo ativo preservando a seção e **descartando a busca**.
   *
   * A seção fica porque é do host: quem estava no Ranking de um jogo quer o
   * Ranking do outro. A busca vai embora porque é do shell anterior — um filtro
   * de agente de Valorant não significa nada no CS2, e carregá-lo adiante
   * devolveria uma tela vazia que parece bug.
   *
   * O descarte acontece por omissão: navegar sem `queryParams` já tira o `q` da
   * URL, e a URL é quem alimenta `searchQuery`.
   */
  selectGame(id: GameId): void {
    const game = gameById(id);
    const section = this.activeSection() ?? DEFAULT_SECTION;

    this.closeRail();
    this._pendingNavigation = this._router.navigate([game.slug, section.id]);
  }

  /**
   * A busca vive na query string, e não num signal solto, para que a URL
   * continue reconstruindo a tela inteira.
   */
  setSearchQuery(raw: string): void {
    const query = normalizeSearchQuery(raw, LIMITS.searchQueryMaxLength);

    this._pendingNavigation = this._router.navigate([], {
      queryParams: { [SEARCH_QUERY_PARAM]: query || null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  setTimezone(zone: string): void {
    if (!isValidTimezone(zone)) return this.refuse(`fuso desconhecido: ${ zone }`);

    this._timezone.set(zone);
  }

  /** Alinha o relógio a uma fonte confiável e desliga o aviso de hora local. */
  syncClock(trustedNow: Date): void {
    if (Number.isNaN(trustedNow.getTime())) return this.refuse('hora de referência inválida');

    this._clockSkewMs.set(trustedNow.getTime() - Date.now());
    this._usingDeviceClock.set(false);
  }

  /** A consulta de hora falhou: volta ao relógio do dispositivo, e avisa. */
  fallbackToDeviceClock(): void {
    this._clockSkewMs.set(0);
    this._usingDeviceClock.set(true);
  }

  setTheme(theme: Theme): void {
    this._theme.set(theme);
  }

  toggleTheme(): void {
    this._theme.update((current) => (current === 'dark' ? 'light' : 'dark'));
  }

  openRail(): void {
    this._railOpen.set(true);
  }

  closeRail(): void {
    this._railOpen.set(false);
  }

  toggleRail(): void {
    this._railOpen.update((open) => !open);
  }

  // --- Internos -------------------------------------------------------------

  private watchUrl(): void {
    this._router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        startWith(null),
        takeUntilDestroyed(this._destroyRef)
      )
      .subscribe(() => this.syncFromUrl());
  }

  private syncFromUrl(): void {
    const tree = this._router.parseUrl(this._router.url);
    const segments = tree.root.children[PRIMARY_OUTLET]?.segments.map((s) => s.path) ?? [];

    const game = gameBySlug(segments[0]);

    this._selectedGame.set(game?.id ?? null);
    this._sectionSegment.set(segments[1] ?? null);

    // Normaliza na leitura também: a query string é editável na barra de
    // endereço, então não basta sanear na escrita.
    const raw = tree.queryParams[SEARCH_QUERY_PARAM];

    this._searchQuery.set(
      typeof raw === 'string' ? normalizeSearchQuery(raw, LIMITS.searchQueryMaxLength) : ''
    );
  }

  /**
   * Tick fora da zona do Angular.
   *
   * Um `setInterval` dentro da zona dispara change detection a cada segundo e
   * deixa a aplicação permanentemente instável — testes que esperam por
   * estabilidade nunca terminariam. O `set` do signal notifica a view sozinho,
   * sem depender da zona.
   */
  private startClock(): void {
    this._zone.runOutsideAngular(() => {
      const id = setInterval(() => this._instant.set(Date.now()), CLOCK_INTERVAL_MS);

      this._destroyRef.onDestroy(() => clearInterval(id));
    });
  }

  private applyTheme(theme: Theme): void {
    const root = this._document.documentElement;

    root.classList.toggle('dark', theme === 'dark');

    try {
      this._document.defaultView?.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Modo privado do Safari e políticas de storage bloqueiam a escrita. O
      // tema continua valendo nesta sessão; só não sobrevive ao reload.
    }
  }

  private readStoredTheme(): Theme {
    try {
      const stored = this._document.defaultView?.localStorage.getItem(THEME_STORAGE_KEY);

      if (stored === 'light' || stored === 'dark') return stored;
    } catch {
      // Segue para a preferência do sistema.
    }

    return this._document.defaultView?.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light';
  }

  /**
   * Recusa registrada, não lançada.
   *
   * Uma exceção aqui atravessaria a fronteira para dentro do remote e poderia
   * derrubar a tela. O host recusa, diz por quê no console e segue de pé.
   */
  private refuse(reason: string): void {
    console.warn(`[esr][host] ação recusada: ${ reason }`);
  }
}
