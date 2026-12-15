import { Component, computed, inject, ChangeDetectionStrategy } from '@angular/core';
import { Router } from '@angular/router';
import { MENU, MENU_AUX } from '../../shared/configs/menu.config';

@Component({
    selector: 'app-coming-soon',
    imports: [],
    templateUrl: './coming-soon.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: './coming-soon.component.scss'
})
export class ComingSoonComponent {
  private readonly _router = inject(Router);

  public readonly label = computed(() => this.labelForCurrentUrl());

  /** Traduz a URL atual no rótulo do menu correspondente, para a mensagem não ficar genérica. */
  private labelForCurrentUrl(): string {
    const segments = this._router.url.split(/[?#]/)[0].split('/').filter(Boolean);
    const [game, section] = segments;

    const gameLabel = MENU.find((item) => item.route === `/${game}`)?.label;
    const sectionLabel = MENU_AUX.find((item) => item.route === `/${section}`)?.label;

    if (gameLabel && sectionLabel) return `${sectionLabel} de ${gameLabel}`;

    return gameLabel ?? sectionLabel ?? 'Esta página';
  }
}
