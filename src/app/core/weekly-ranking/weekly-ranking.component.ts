import { ChangeDetectionStrategy, Component } from '@angular/core';

interface IRankedPlayer {
  rank: number;
  name: string;
  team: string;
  avatar: string;
}

@Component({
  selector: 'app-weekly-ranking',
  imports: [],
  templateUrl: './weekly-ranking.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './weekly-ranking.component.scss'
})
export class WeeklyRankingComponent {
  // Fixo por enquanto: ainda não há fonte de dados de ranking.
  public readonly players: IRankedPlayer[] = [
    { rank: 1, name: 'Aspas', team: 'MIBR', avatar: '2game' },
    { rank: 2, name: 'Aspas', team: 'MIBR', avatar: '2game' },
    { rank: 3, name: 'zekken', team: 'SENTINELS', avatar: '2game' },
  ];
}
