import { ChangeDetectionStrategy, Component } from '@angular/core';
import { GameRailComponent } from '../game-rail/game-rail.component';
import { HeaderComponent } from '../header/header.component';

@Component({
  selector: 'app-layout',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [HeaderComponent, GameRailComponent],
  templateUrl: './layout.component.html',
  styleUrl: './layout.component.scss',
})
export class LayoutComponent {}
