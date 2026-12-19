import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { Router } from '@angular/router';

export type RemoteFailure =
  /** O bundle do remote não carregou: rede, 404, origem fora do ar. */
  | 'offline'
  /** Carregou, mas passou do tempo aceitável. */
  | 'timeout'
  /** Carregou, mas o `./manifest` não passou na validação do contrato. */
  | 'invalid'
  /** Carregou, mas implementa outra major do contrato. */
  | 'incompatible';

/**
 * O "Error Boundary" do host — em Angular, uma rota de fallback.
 *
 * Não existe `<ErrorBoundary>` nem `<Suspense>` aqui: o equivalente é a rota
 * resolver para **este** componente quando `loadRemoteModule` rejeita, de modo
 * que a falha do remote fique contida no outlet. Header, game rail e sidebar
 * continuam montados e navegáveis — o host não cai junto.
 *
 * Distinto do `coming-soon`, que significa "este jogo ainda não foi
 * publicado". Aqui o remote existe e falhou, então há o que tentar de novo.
 */
@Component({
  selector: 'app-remote-fallback',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './remote-fallback.component.scss',
  template: `
    <section class="l-fallback" role="alert" aria-live="polite">
      <i class="fa-solid fa-plug-circle-exclamation l-fallback__icon" aria-hidden="true"></i>

      <h1 class="l-fallback__title">{{ title() }}</h1>
      <p class="l-fallback__text">{{ message() }}</p>

      @if (detail()) {
        <!-- Interpolado como texto. O detalhe vem de describeRejection, que já
             recusa markup, mas o host não depende disso para escapar. -->
        <p class="l-fallback__detail">{{ detail() }}</p>
      }

      <div class="l-fallback__actions">
        <button
          type="button"
          class="l-fallback__button l-fallback__button--primary"
          [attr.aria-label]="'Tentar carregar ' + gameLabel() + ' novamente'"
          (click)="retry()">
          Tentar de novo
        </button>
      </div>
    </section>
  `,
})
export class RemoteFallbackComponent {
  private readonly _router = inject(Router);

  readonly gameLabel = input.required<string>();
  readonly reason = input.required<RemoteFailure>();
  /** Mensagem técnica curta, quando houver. */
  readonly detail = input<string | null>(null);

  title(): string {
    return this.reason() === 'offline'
      ? `${ this.gameLabel() } está fora do ar`
      : `${ this.gameLabel() } não pôde ser carregado`;
  }

  message(): string {
    switch (this.reason()) {
      case 'offline':
        return 'Não conseguimos carregar este jogo agora. O resto do site continua funcionando — escolha outro jogo no menu lateral enquanto isso.';
      case 'timeout':
        return 'Este jogo demorou demais para responder. Pode ser lentidão momentânea.';
      case 'invalid':
        return 'Este jogo respondeu com dados que o site não reconhece. Já estamos sabendo.';
      case 'incompatible':
        return 'Este jogo está numa versão incompatível com o site. Uma atualização deve resolver.';
    }
  }

  retry(): void {
    // `onSameUrlNavigation` não está ligado, então recarregar a mesma URL não
    // reexecuta o `loadChildren`. Navegar para fora e voltar, sim.
    const url = this._router.url;

    void this._router.navigateByUrl('/', { skipLocationChange: true }).then(() => {
      void this._router.navigateByUrl(url);
    });
  }
}
