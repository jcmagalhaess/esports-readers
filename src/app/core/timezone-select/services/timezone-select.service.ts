import { Injectable } from '@angular/core';
import { BehaviorSubject, finalize } from 'rxjs';
import { TimezoneOutput } from './entities/timezone.entity';
import { TimezoneSelectRepository } from './repository/timezone-select.repository';

@Injectable({
  providedIn: 'root',
})
export class TimezoneSelectService {
  public loadingList$ = new BehaviorSubject<boolean>(false);
  public loadingByName$ = new BehaviorSubject<boolean>(false);

  constructor(private readonly _repository: TimezoneSelectRepository) {}

  public getTimezoneList() {
    return new Promise<string[]>((resolve, reject) => {
      this.loadingList$.next(true);

      this._repository
        .getTimezoneList()
        .pipe(finalize(() => this.loadingList$.next(false)))
        .subscribe({
          next: (res) => resolve(res),
          error: (err) => reject(err),
        });
    });
  }

  public getTimezoneByName(zone: string) {
    return new Promise<TimezoneOutput>((resolve, reject) => {
      this.loadingByName$.next(true);
      this._repository
        .getTimezoneByName(zone)
        .pipe(finalize(() => this.loadingByName$.next(false)))
        .subscribe({
          next: (res) => resolve(res),
          error: (err) => reject(err),
        });
    });
  }

  /**
   * Lista IANA que o próprio navegador conhece, usada quando a timeapi.io não
   * responde. Não é uma lista reduzida: é a mesma base de fusos.
   */
  public getLocalTimezoneList(): string[] {
    if (typeof Intl.supportedValuesOf !== 'function') return [];

    return Intl.supportedValuesOf('timeZone');
  }

  /**
   * Hora corrente em `zone`, calculada no navegador.
   *
   * Devolve um Date cujo horário de parede *local* é o do fuso pedido, porque é
   * assim que o `date` pipe vai formatá-lo — a mesma convenção do payload da
   * API, que vem sem offset. Deslocar o Date é o que faz `HH:mm` exibir a hora
   * do fuso escolhido em vez da hora do navegador.
   */
  public getLocalTimeInZone(zone: string, now: Date = new Date()): Date {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: zone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).formatToParts(now);

    const at = (type: Intl.DateTimeFormatPartTypes) =>
      Number(parts.find((part) => part.type === type)?.value);

    return new Date(
      at('year'),
      at('month') - 1,
      at('day'),
      at('hour'),
      at('minute'),
      at('second')
    );
  }
}
