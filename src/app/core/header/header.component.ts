import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { HostStateService } from '../host-state/host-state.service';
import { TimezoneSelectComponent } from '../timezone-select/containers/timezone-select.component';
import { SECTIONS } from '../../shared/configs/sections.config';

/**
 * Barra superior fixa.
 *
 * Fixa (`position: sticky`) porque é onde vivem a troca de jogo no mobile, a
 * busca e o relógio — some do alcance no scroll e o usuário precisa voltar ao
 * topo para cada uma dessas coisas.
 */
@Component({
  selector: 'app-header',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, RouterLinkActive, TimezoneSelectComponent],
  templateUrl: './header.component.html',
  styleUrl: './header.component.scss',
})
export class HeaderComponent {
  private readonly _hostState = inject(HostStateService);

  readonly sections = SECTIONS;
  readonly activeGame = this._hostState.activeGame;
  readonly gameRoutePrefix = this._hostState.gameRoutePrefix;
  readonly searchQuery = this._hostState.searchQuery;
  readonly theme = this._hostState.theme;
  readonly railOpen = this._hostState.railOpen;

  /**
   * Subtítulo: o remote ativo, não o nome bonito do jogo.
   *
   * Mostrar `esr-valorant` em vez de "Valorant" é deliberado — num host de
   * micro frontends, saber **qual bundle** está montado é o que torna um bug
   * reportável.
   */
  readonly activeRemote = computed(() => this.activeGame()?.remoteName ?? 'nenhum remote ativo');

  readonly themeLabel = computed(() =>
    this.theme() === 'dark' ? 'Mudar para tema claro' : 'Mudar para tema escuro'
  );

  toggleRail(): void {
    this._hostState.toggleRail();
  }

  toggleTheme(): void {
    this._hostState.toggleTheme();
  }

  /**
   * A busca vai para a URL, que é a fonte da verdade — e passa pela
   * normalização do contrato antes de chegar a qualquer shell.
   */
  onSearch(event: Event): void {
    this._hostState.setSearchQuery((event.target as HTMLInputElement).value);
  }

  clearSearch(): void {
    this._hostState.setSearchQuery('');
  }
}
