import { ComponentFixture, TestBed } from '@angular/core/testing';

import { LeaguesComponent } from './leagues.component';

describe('LeaguesComponent', () => {
  let component: LeaguesComponent;
  let fixture: ComponentFixture<LeaguesComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LeaguesComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(LeaguesComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('renderiza uma entrada por liga', () => {
    const items = fixture.nativeElement.querySelectorAll('.leagues__item');

    expect(items.length).toBe(component.leagues.length);
    expect(items[0].textContent).toContain('VCT Americas');
  });

  it('aponta os logos para assets que existem no bundle', () => {
    const imgs: HTMLImageElement[] = Array.from(
      fixture.nativeElement.querySelectorAll('.leagues__logo img')
    );

    // Caminho relativo ao <base href="/">, então independe da profundidade da rota.
    for (const img of imgs) {
      expect(img.getAttribute('src')).toMatch(/^assets\/img\/vct-[a-z]+\.png$/);
      expect(img.getAttribute('alt')).toBeTruthy();
    }
  });
});
