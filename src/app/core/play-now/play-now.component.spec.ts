import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';

import { PlayNowComponent } from './play-now.component';

describe('PlayNowComponent', () => {
  let component: PlayNowComponent;
  let fixture: ComponentFixture<PlayNowComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PlayNowComponent],
      providers: [provideNoopAnimations()],
    })
    .compileComponents();

    fixture = TestBed.createComponent(PlayNowComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('mostra o placar com os dois times', () => {
    const el = fixture.nativeElement;

    expect(el.querySelector('.play-now__scoreboard').textContent.trim()).toBe('3 : 1');
    expect(el.querySelectorAll('.play-now__team').length).toBe(2);
    expect(el.textContent).toContain('Team A');
    expect(el.textContent).toContain('Team B');
  });

  it('dá nome acessível aos controles do slider', () => {
    const buttons: HTMLElement[] = Array.from(
      fixture.nativeElement.querySelectorAll('.play-now__controller button')
    );

    expect(buttons.length).toBe(2);
    for (const button of buttons) {
      expect(button.getAttribute('aria-label')).toBeTruthy();
    }
  });
});
