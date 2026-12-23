import { ChangeDetectionStrategy, Component, ElementRef, effect, inject, viewChild } from '@angular/core';
import { type GameId } from '@esr/host-contract';
import { HostStateService } from '../host-state/host-state.service';
import { GAMES } from '../../shared/configs/games.config';

/**
 * Game rail: coluna fixa a partir de 1024px, drawer abaixo disso.
 *
 * É o mesmo componente nos dois casos, trocando só a apresentação por media
 * query. Duas árvores separadas significariam dois lugares para esquecer um
 * `aria-current` ou um estado ativo.
 */
@Component({
  selector: 'app-game-rail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './game-rail.component.html',
  styleUrl: './game-rail.component.scss',
  host: {
    '(document:keydown.escape)': 'onEscape()',
  },
})
export class GameRailComponent {
  private readonly _hostState = inject(HostStateService);

  readonly games = GAMES;
  readonly selectedGame = this._hostState.selectedGame;
  readonly railOpen = this._hostState.railOpen;

  private readonly _panel = viewChild<ElementRef<HTMLElement>>('panel');

  constructor() {
    effect(() => {
      // Abrir o drawer e deixar o foco lá atrás faz o leitor de tela continuar
      // lendo a página de baixo, e o primeiro Tab voltar para o header.
      if (this.railOpen()) queueMicrotask(() => this.focusFirstItem());
    });
  }

  select(id: GameId): void {
    this._hostState.selectGame(id);
  }

  close(): void {
    this._hostState.closeRail();
  }

  onEscape(): void {
    if (this.railOpen()) this.close();
  }

  /**
   * Prende o Tab dentro do drawer enquanto ele está aberto.
   *
   * Sem isto o foco sai para o conteúdo atrás do overlay — que está
   * visualmente coberto e logicamente inalcançável, o estado mais
   * desorientador possível para quem navega por teclado.
   */
  onPanelKeydown(event: KeyboardEvent): void {
    if (event.key !== 'Tab' || !this.railOpen()) return;

    const focusables = this.focusableItems();

    if (focusables.length === 0) return;

    const first = focusables[0]!;
    const last = focusables[focusables.length - 1]!;
    const active = document.activeElement;

    if (event.shiftKey && active === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  }

  /**
   * Botões que realmente recebem foco.
   *
   * O filtro de visibilidade não é zelo: o botão de fechar é `display: none` no
   * desktop, e um `querySelectorAll` cru o incluiria. O ciclo do Tab contaria
   * um elemento a mais nas pontas e `focus()` nele seria um silêncio — o foco
   * ficaria onde estava, sem erro nenhum para explicar.
   */
  private focusableItems(): HTMLElement[] {
    const panel = this._panel()?.nativeElement;

    if (!panel) return [];

    return Array.from(panel.querySelectorAll<HTMLElement>('button:not([disabled])')).filter(
      (el) => el.offsetWidth > 0 || el.offsetHeight > 0
    );
  }

  private focusFirstItem(): void {
    this.focusableItems()[0]?.focus();
  }
}
