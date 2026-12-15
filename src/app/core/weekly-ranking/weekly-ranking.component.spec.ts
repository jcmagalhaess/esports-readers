import { ComponentFixture, TestBed } from '@angular/core/testing';

import { WeeklyRankingComponent } from './weekly-ranking.component';

describe('WeeklyRankingComponent', () => {
  let component: WeeklyRankingComponent;
  let fixture: ComponentFixture<WeeklyRankingComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [WeeklyRankingComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(WeeklyRankingComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('renderiza uma linha por jogador, em ordem de colocação', () => {
    const ranks: HTMLElement[] = Array.from(
      fixture.nativeElement.querySelectorAll('.weekly-ranking__rank')
    );

    expect(ranks.length).toBe(component.players.length);
    expect(ranks.map((el) => el.textContent?.trim())).toEqual(['1', '2', '3']);
  });

  it('mostra nome e time de cada jogador', () => {
    const items: HTMLElement[] = Array.from(
      fixture.nativeElement.querySelectorAll('.weekly-ranking__item')
    );

    expect(items[2].textContent).toContain('zekken');
    expect(items[2].textContent).toContain('SENTINELS');
  });
});
