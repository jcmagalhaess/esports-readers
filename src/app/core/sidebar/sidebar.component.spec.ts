import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';

import { SidebarComponent } from './sidebar.component';

describe('SidebarComponent', () => {
  let component: SidebarComponent;
  let fixture: ComponentFixture<SidebarComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SidebarComponent],
      providers: [provideNoopAnimations()],
    })
    .compileComponents();

    fixture = TestBed.createComponent(SidebarComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('compõe os três blocos da barra lateral', () => {
    const el = fixture.nativeElement;

    expect(el.querySelector('app-play-now')).toBeTruthy();
    expect(el.querySelector('app-weekly-ranking')).toBeTruthy();
    expect(el.querySelector('app-leagues')).toBeTruthy();
  });
});
