import { provideHttpClient, withXhr } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';

import { TimezoneSelectService } from '../services/timezone-select.service';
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
    expect(component.usingDeviceClock()).toBeFalse();
  });

  it('cai para a lista de fusos do navegador quando a API falha', async () => {
    fixture.detectChanges();

    httpMock.expectOne(LIST_URL).error(new ProgressEvent('network error'));
    httpMock
      .expectOne((req) => req.url.includes('/TimeZone/zone'))
      .flush({ timeZone: 'America/Fortaleza', currentLocalTime: '2026-01-01T10:30:00' });

    await fixture.whenStable();
    fixture.detectChanges();

    // O select precisa continuar oferecendo opções, senão o fuso vira fixo.
    expect(component.timezoneList().length).toBeGreaterThan(0);
    expect(component.timezoneList()).toContain('America/Fortaleza');
  });

  it('usa o horário calculado para o fuso escolhido quando a API falha, em vez do horário do navegador', async () => {
    // Fixar o retorno isola a ligação do cálculo em si, que os testes do
    // serviço cobrem. Sem isso o teste passaria à toa numa máquina que já
    // estivesse no fuso consultado.
    const service = TestBed.inject(TimezoneSelectService);
    const computed = new Date(2026, 0, 1, 21, 30);
    spyOn(service, 'getLocalTimeInZone').and.returnValue(computed);

    fixture.detectChanges();

    httpMock.expectOne(LIST_URL).flush(['America/Fortaleza', 'Asia/Tokyo']);
    httpMock
      .expectOne((req) => req.url.includes('/TimeZone/zone'))
      .error(new ProgressEvent('network error'));

    await fixture.whenStable();
    fixture.detectChanges();

    expect(service.getLocalTimeInZone).toHaveBeenCalledWith('America/Fortaleza');
    expect(component.currentLocalTime()).toEqual(computed);
    expect(component.usingDeviceClock()).toBeTrue();
    expect(component.tooltip()).toContain('horário do dispositivo');
  });

  it('volta a marcar o horário como autoritativo quando a API responde de novo', async () => {
    fixture.detectChanges();

    httpMock.expectOne(LIST_URL).flush(['America/Fortaleza', 'Asia/Tokyo']);
    httpMock
      .expectOne((req) => req.url.includes('/TimeZone/zone'))
      .error(new ProgressEvent('network error'));

    await fixture.whenStable();
    expect(component.usingDeviceClock()).toBeTrue();

    component.timezone.setValue('Asia/Tokyo');
    httpMock
      .expectOne((req) => req.url.includes('/TimeZone/zone'))
      .flush({ timeZone: 'Asia/Tokyo', currentLocalTime: '2026-01-01T22:30:00' });

    await fixture.whenStable();
    fixture.detectChanges();

    expect(component.usingDeviceClock()).toBeFalse();
    expect(component.currentLocalTime().getHours()).toBe(22);
    expect(component.tooltip()).toBe('Asia/Tokyo');
  });
});
