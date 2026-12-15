import { CommonModule } from '@angular/common';
import { Component, computed, DestroyRef, inject, OnInit, signal, ChangeDetectionStrategy } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { MatTooltipModule } from '@angular/material/tooltip';
import { startWith } from 'rxjs';
import { TimezoneSelectService } from '../services/timezone-select.service';


@Component({
    selector: 'app-timezone-select',
    imports: [
      CommonModule,
      MatFormFieldModule,
      MatSelectModule,
      ReactiveFormsModule,
      MatTooltipModule,
      MatProgressSpinnerModule
    ],
    standalone: true,
    templateUrl: './timezone-select.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: './timezone-select.component.scss'
})
export class TimezoneSelectComponent implements OnInit {
  private readonly _service = inject(TimezoneSelectService);
  private readonly _destroyRef = inject(DestroyRef);

  public timezone = new FormControl<string>('America/Fortaleza');
  public timezoneList = signal<string[]>([]);
  public currentLocalTime = signal<Date>(new Date());

  /**
   * Verdadeiro quando o horário veio do relógio do dispositivo, e não da API.
   * O horário continua sendo o do fuso escolhido, mas depende de o relógio
   * local estar certo — por isso a interface avisa.
   */
  public readonly usingDeviceClock = signal<boolean>(false);

  private readonly _loadingList = toSignal(this._service.loadingList$, { initialValue: false });
  private readonly _loadingByName = toSignal(this._service.loadingByName$, { initialValue: false });

  public readonly loading = computed(() => this._loadingList() || this._loadingByName());

  public ngOnInit(): void {
    this._service
      .getTimezoneList()
      .then((res) => this.timezoneList.set(res))
      // Sem isso o select fica sem nenhuma opção e o fuso vira um valor fixo.
      .catch(() => this.timezoneList.set(this._service.getLocalTimezoneList()));

    // `startWith` garante que o horário exibido seja o do fuso padrão, e não o do navegador.
    this.timezone.valueChanges
      .pipe(startWith(this.timezone.value), takeUntilDestroyed(this._destroyRef))
      .subscribe((zone) => {
        if (!zone) return;

        this._service
          .getTimezoneByName(zone)
          .then((res) => {
            this.currentLocalTime.set(new Date(res.currentLocalTime));
            this.usingDeviceClock.set(false);
          })
          // Sem isso o horário congela no do navegador, exibido sob o rótulo de
          // outro fuso — errado sem parecer errado.
          .catch(() => {
            this.currentLocalTime.set(this._service.getLocalTimeInZone(zone));
            this.usingDeviceClock.set(true);
          });
      });
  }

  // Método, e não `computed`: `timezone.value` é um FormControl, fora do grafo
  // de signals, então um computed ficaria preso ao rótulo do primeiro fuso.
  public tooltip() {
    const label = this.formatedLabel(this.timezone.value);

    return this.usingDeviceClock()
      ? `${ label } — horário do dispositivo, a consulta de horário falhou`
      : label;
  }

  public formatedLabel(label: string | null) {
    if (!label) return '';

    return label.replace('_', ' ');
  }
}
