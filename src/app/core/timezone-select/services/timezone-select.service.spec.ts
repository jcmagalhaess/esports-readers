import { provideHttpClient, withXhr } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { TimezoneSelectService } from './timezone-select.service';

describe('TimezoneSelectService', () => {
  let service: TimezoneSelectService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(withXhr()), provideHttpClientTesting()],
    });
    service = TestBed.inject(TimezoneSelectService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('baixa o loading mesmo quando a requisição falha', async () => {
    const pending = service.getTimezoneList();
    expect(service.loadingList$.value).toBeTrue();

    httpMock
      .expectOne('https://timeapi.io/api/TimeZone/AvailableTimeZones')
      .error(new ProgressEvent('network error'));

    await expectAsync(pending).toBeRejected();
    expect(service.loadingList$.value).toBeFalse();
  });

  it('entrega a lista de fusos do navegador', () => {
    const list = service.getLocalTimezoneList();

    expect(list.length).toBeGreaterThan(0);
    expect(list).toContain('America/Fortaleza');
    expect(list).toContain('Asia/Tokyo');
  });

  it('calcula a hora de um fuso sem rede', () => {
    // Instante fixo em UTC: 2026-01-01T12:00:00Z.
    const instant = new Date(Date.UTC(2026, 0, 1, 12, 0, 0));

    // Fortaleza é UTC-3 o ano todo, e Tóquio UTC+9 — ambos sem horário de verão.
    const fortaleza = service.getLocalTimeInZone('America/Fortaleza', instant);
    const tokyo = service.getLocalTimeInZone('Asia/Tokyo', instant);

    expect(fortaleza.getHours()).toBe(9);
    expect(tokyo.getHours()).toBe(21);
    expect(tokyo.getDate()).toBe(1);
  });

  describe('toUtcInstant', () => {
    const payload = (currentLocalTime: string, seconds: number) =>
      ({
        timeZone: 'x',
        currentLocalTime,
        currentUtcOffset: { seconds, milliseconds: 0, ticks: 0, nanoseconds: 0 },
      }) as never;

    it('transforma hora de parede mais offset num instante UTC', () => {
      // 10:30 em Fortaleza (UTC-3) é 13:30 UTC.
      const instant = service.toUtcInstant(payload('2026-01-01T10:30:00', -3 * 3600));

      expect(instant?.toISOString()).toBe('2026-01-01T13:30:00.000Z');
    });

    it('funciona com offset positivo', () => {
      // 22:30 em Tóquio (UTC+9) é 13:30 UTC.
      const instant = service.toUtcInstant(payload('2026-01-01T22:30:00', 9 * 3600));

      expect(instant?.toISOString()).toBe('2026-01-01T13:30:00.000Z');
    });

    it('devolve null sem offset, em vez de adivinhar', () => {
      const semOffset = { timeZone: 'x', currentLocalTime: '2026-01-01T10:30:00' } as never;

      expect(service.toUtcInstant(semOffset)).toBeNull();
    });

    it('devolve null quando a hora não parseia', () => {
      expect(service.toUtcInstant(payload('não é hora', 0))).toBeNull();
    });
  });

  it('respeita o horário de verão do fuso, e não o do navegador', () => {
    // Em julho Nova York está em EDT (UTC-4); em janeiro, EST (UTC-5).
    const julho = service.getLocalTimeInZone(
      'America/New_York',
      new Date(Date.UTC(2026, 6, 1, 12, 0, 0))
    );
    const janeiro = service.getLocalTimeInZone(
      'America/New_York',
      new Date(Date.UTC(2026, 0, 1, 12, 0, 0))
    );

    expect(julho.getHours()).toBe(8);
    expect(janeiro.getHours()).toBe(7);
  });
});
