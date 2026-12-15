import { ChangeDetectionStrategy, Component } from '@angular/core';

interface ILeague {
  name: string;
  logo: string;
}

@Component({
  selector: 'app-leagues',
  imports: [],
  templateUrl: './leagues.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './leagues.component.scss'
})
export class LeaguesComponent {
  // Fixo por enquanto: ainda não há fonte de dados de ligas.
  public readonly leagues: ILeague[] = [
    { name: 'VCT Americas', logo: 'vct-americas' },
    { name: 'VCT Emea', logo: 'vct-emea' },
    { name: 'VCT Pacific', logo: 'vct-pacific' },
    { name: 'VCT Chinese', logo: 'vct-chinese' },
  ];
}
