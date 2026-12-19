import { Component, computed, inject, ChangeDetectionStrategy } from '@angular/core';
import { Router } from '@angular/router';
import { gameBySlug } from '../../shared/configs/games.config';
import { sectionById } from '../../shared/configs/sections.config';

@Component({
    selector: 'app-coming-soon',
    imports: [],
    templateUrl: './coming-soon.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrl: './coming-soon.component.scss'
})
export class ComingSoonComponent {
  private readonly _router = inject(Router);

  public readonly label = computed(() => this.labelForCurrentUrl());

  /** Traduz a URL atual no rótulo correspondente, para a mensagem não ficar genérica. */
  private labelForCurrentUrl(): string {
    const segments = this._router.url.split(/[?#]/)[0]!.split('/').filter(Boolean);
    const [gameSlug, sectionId] = segments;

    const gameLabel = gameBySlug(gameSlug)?.label;
    const sectionLabel = sectionById(sectionId)?.label;

    if (gameLabel && sectionLabel) return `${ sectionLabel } de ${ gameLabel }`;

    return gameLabel ?? sectionLabel ?? 'Esta página';
  }
}
