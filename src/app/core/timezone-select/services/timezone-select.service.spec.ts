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
});
