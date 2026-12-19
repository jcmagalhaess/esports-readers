import { Injectable } from '@angular/core';
import { BehaviorSubject, finalize } from 'rxjs';
import { zonedTime } from '../../clock/zoned-time';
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
   * Delega para `zonedTime`, que é a mesma conversão usada pelo relógio do
   * host. Duas cópias dessa aritmética divergiriam no primeiro ajuste.
   */
  public getLocalTimeInZone(zone: string, now: Date = new Date()): Date {
    return zonedTime(zone, now);
  }

  /**
   * Instante UTC verdadeiro a partir da resposta da API.
   *
   * `currentLocalTime` vem **sem offset** — é hora de parede do fuso, não um
   * instante. Interpretá-la como UTC e descontar `currentUtcOffset.seconds` é
   * o que a transforma num ponto na linha do tempo, que é o único formato em
   * que dá para comparar com o relógio do dispositivo e medir o desvio.
   *
   * Devolve `null` quando o payload não permite esse cálculo: melhor assumir o
   * relógio local, e avisar, do que deslocar a hora por um palpite.
   */
  public toUtcInstant(output: TimezoneOutput): Date | null {
    const offsetSeconds = output?.currentUtcOffset?.seconds;

    if (typeof offsetSeconds !== 'number' || !Number.isFinite(offsetSeconds)) return null;

    const wallClockAsUtc = Date.parse(`${ output.currentLocalTime }Z`);

    if (Number.isNaN(wallClockAsUtc)) return null;

    return new Date(wallClockAsUtc - offsetSeconds * 1000);
  }
}
