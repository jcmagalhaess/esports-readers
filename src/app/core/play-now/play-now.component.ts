import { ChangeDetectionStrategy, Component } from '@angular/core';
import { MatIconButton } from '@angular/material/button';

interface IPlayNowTeam {
  name: string;
  logo: string;
  score: number;
}

@Component({
  selector: 'app-play-now',
  imports: [MatIconButton],
  templateUrl: './play-now.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './play-now.component.scss'
})
export class PlayNowComponent {
  // Fixo por enquanto: ainda não há fonte de dados de partidas ao vivo, e os
  // controles de navegação do slider não têm o que percorrer.
  public readonly league = 'VCT Americas';
  public readonly home: IPlayNowTeam = { name: 'Team A', logo: '2game', score: 3 };
  public readonly away: IPlayNowTeam = { name: 'Team B', logo: 'eg', score: 1 };
}
