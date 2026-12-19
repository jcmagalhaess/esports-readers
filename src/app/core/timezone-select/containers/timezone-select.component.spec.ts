import { provideHttpClient, withXhr } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';

import { HostStateService } from '../../host-state/host-state.service';
import { TimezoneSelectComponent } from './timezone-select.component';

const LIST_URL = 'https://timeapi.io/api/TimeZone/AvailableTimeZones';

/**
 * A API devolve `currentLocalTime` **sem** offset — é hora de parede, não
 * instante — e o offset num campo à parte. Os dois juntos são o que permite
 * calcular o desvio do relógio do dispositivo, então o payload de teste
 * precisa trazer ambos, como o serviço real traz.
 */
const zoneResponse = (timeZone: string, currentLocalTime: string, offsetSeconds: number) => ({
  timeZone,
  currentLocalTime,
  currentUtcOffset: { seconds: offsetSeconds, milliseconds: 0, ticks: 0, nanoseconds: 0 },
});

const FORTALEZA = -3 * 3600;
const TOKYO = 9 * 3600;

describe('TimezoneSelectComponent', () => {
  let component: TimezoneSelectComponent;
  let fixture: ComponentFixture<TimezoneSelectComponent>;
  let httpMock: HttpTestingController;
  let hostState: HostStateService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TimezoneSelectComponent],
      providers: [
        provideHttpClient(withXhr()),
        provideHttpClientTesting(),
        provideNoopAnimations(),
        provideRouter([]),
      ],
    })
    .compileComponents();

    fixture = TestBed.createComponent(TimezoneSelectComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    hostState = TestBed.inject(HostStateService);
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
      .flush(zoneResponse('America/Fortaleza', '2026-01-01T10:30:00', FORTALEZA));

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
      .flush(zoneResponse('America/Fortaleza', '2026-01-01T10:30:00', FORTALEZA));

    await fixture.whenStable();
    fixture.detectChanges();

    // O select precisa continuar oferecendo opções, senão o fuso vira fixo.
    expect(component.timezoneList().length).toBeGreaterThan(0);
    expect(component.timezoneList()).toContain('America/Fortaleza');
  });

  it('usa o horário calculado para o fuso escolhido quando a API falha, em vez do horário do navegador', async () => {
    fixture.detectChanges();

    httpMock.expectOne(LIST_URL).flush(['America/Fortaleza', 'Asia/Tokyo']);
    httpMock
      .expectOne((req) => req.url.includes('/TimeZone/zone'))
      .error(new ProgressEvent('network error'));

    await fixture.whenStable();
    fixture.detectChanges();

    // Sem rede, a hora é a do dispositivo convertida para o fuso escolhido —
    // nunca a hora de parede do navegador sob o rótulo de outro fuso.
    const esperado = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Fortaleza',
      hourCycle: 'h23',
      hour: '2-digit',
    }).format(new Date());

    expect(component.currentLocalTime().getHours()).toBe(Number(esperado));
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
      .flush(zoneResponse('Asia/Tokyo', '2026-01-01T22:30:00', TOKYO));

    await fixture.whenStable();
    fixture.detectChanges();

    expect(component.usingDeviceClock()).toBeFalse();
    expect(component.currentLocalTime().getHours()).toBe(22);
    expect(component.tooltip()).toBe('Asia/Tokyo');
  });

  it('avisa que o horário é do dispositivo quando o payload não traz o offset', async () => {
    fixture.detectChanges();

    httpMock.expectOne(LIST_URL).flush(['America/Fortaleza']);
    // Sem `currentUtcOffset` não há como transformar hora de parede em
    // instante, logo não há como medir desvio. Vale tanto quanto falha de rede.
    httpMock
      .expectOne((req) => req.url.includes('/TimeZone/zone'))
      .flush({ timeZone: 'America/Fortaleza', currentLocalTime: '2026-01-01T10:30:00' });

    await fixture.whenStable();
    fixture.detectChanges();

    expect(component.usingDeviceClock()).toBeTrue();
  });

  it('entrega o fuso escolhido ao estado do host, que é quem o publica no contrato', async () => {
    fixture.detectChanges();

    httpMock.expectOne(LIST_URL).flush(['America/Fortaleza', 'Asia/Tokyo']);
    httpMock
      .expectOne((req) => req.url.includes('/TimeZone/zone'))
      .flush(zoneResponse('America/Fortaleza', '2026-01-01T10:30:00', FORTALEZA));

    await fixture.whenStable();

    component.timezone.setValue('Asia/Tokyo');
    httpMock
      .expectOne((req) => req.url.includes('/TimeZone/zone'))
      .flush(zoneResponse('Asia/Tokyo', '2026-01-01T22:30:00', TOKYO));

    await fixture.whenStable();

    expect(hostState.timezone()).toBe('Asia/Tokyo');
  });
});
