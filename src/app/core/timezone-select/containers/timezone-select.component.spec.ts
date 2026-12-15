import { provideHttpClient, withXhr } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';

import { TimezoneSelectComponent } from './timezone-select.component';

const LIST_URL = 'https://timeapi.io/api/TimeZone/AvailableTimeZones';

describe('TimezoneSelectComponent', () => {
  let component: TimezoneSelectComponent;
  let fixture: ComponentFixture<TimezoneSelectComponent>;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TimezoneSelectComponent],
      providers: [
        provideHttpClient(withXhr()),
        provideHttpClientTesting(),
        provideNoopAnimations(),
      ],
    })
    .compileComponents();

    fixture = TestBed.createComponent(TimezoneSelectComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('troca underscore por espaço no rótulo do fuso', () => {
    expect(component.formatedLabel('America/Sao_Paulo')).toBe('America/Sao Paulo');
    expect(component.formatedLabel(null)).toBe('');
  });

  it('renderiza sem quebrar o mat-form-field e carrega lista e horário do fuso padrão', async () => {
    fixture.detectChanges();

    httpMock.expectOne(LIST_URL).flush(['America/Fortaleza', 'America/Sao_Paulo']);
    httpMock
      .expectOne((req) => req.url.includes('/TimeZone/zone'))
      .flush({ timeZone: 'America/Fortaleza', currentLocalTime: '2026-01-01T10:30:00' });

    await fixture.whenStable();
    fixture.detectChanges();

    expect(component.timezoneList()).toEqual(['America/Fortaleza', 'America/Sao_Paulo']);
    expect(component.currentLocalTime().getHours()).toBe(10);
    expect(component.loading()).toBeFalse();
  });
});
