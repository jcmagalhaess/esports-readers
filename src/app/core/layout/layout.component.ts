
import { Component, inject, ChangeDetectionStrategy } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatTabsModule } from '@angular/material/tabs';
import { MatTooltipModule } from '@angular/material/tooltip';
import { NavigationEnd, Router, RouterModule } from '@angular/router';
import { filter, startWith } from 'rxjs';
import { MENU, routeMFESignal } from '../../shared/configs/menu.config';
import { IMenu } from '../../shared/interfaces/menu.interface';
import { SidebarComponent } from '../sidebar/sidebar.component';
import { TopBarComponent } from '../top-bar/top-bar.component';

@Component({
    selector: 'app-layout',
    imports: [
    RouterModule,
    MatTabsModule,
    MatTooltipModule,
    TopBarComponent,
    SidebarComponent
],
    templateUrl: './layout.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: './layout.component.scss'
})
export class LayoutComponent {
  private readonly _router = inject(Router);

  public navLinks: IMenu[] = MENU;

  constructor() {
    this._router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        startWith(null),
        takeUntilDestroyed()
      )
      .subscribe(() => routeMFESignal.set(this.currentMFERoute()));
  }

  public routerAssets(item: string) {
    return `../../../assets/img${item}.png`;
  }

  /** Primeiro segmento da URL atual (ex.: `/valorant`), usado como prefixo das rotas da topbar. */
  private currentMFERoute(): string {
    const [segment] = this._router.url.split(/[?#]/)[0].split('/').filter(Boolean);

    return segment ? `/${segment}` : '';
  }
}
