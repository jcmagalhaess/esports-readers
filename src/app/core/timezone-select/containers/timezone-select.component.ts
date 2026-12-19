import { CommonModule } from '@angular/common';
import { Component, computed, DestroyRef, inject, OnInit, signal, ChangeDetectionStrategy } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { MatTooltipModule } from '@angular/material/tooltip';
import { DEFAULT_TIMEZONE } from '@esr/host-contract';
import { startWith } from 'rxjs';
import { HostStateService } from '../../host-state/host-state.service';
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
  private readonly _hostState = inject(HostStateService);
  private readonly _destroyRef = inject(DestroyRef);

  public timezone = new FormControl<string>(DEFAULT_TIMEZONE);
  public timezoneList = signal<string[]>([]);

  /**
   * O horário exibido vem do relógio do host, não de um estado próprio.
   *
   * Este componente **escolhe** o fuso e **alimenta** o relógio com a hora da
   * API; quem guarda a hora é o `HostStateService`, porque a mesma hora precisa
   * chegar aos remotes pelo contrato. Dois relógios na mesma tela divergem.
   */
  public readonly currentLocalTime = this._hostState.now;

  /**
   * Verdadeiro quando o horário veio do relógio do dispositivo, e não da API.
   * O horário continua sendo o do fuso escolhido, mas depende de o relógio
   * local estar certo — por isso a interface avisa.
   */
  public readonly usingDeviceClock = this._hostState.usingDeviceClock;

  /** `BRT` para America/Fortaleza. Derivado do ICU, não tabelado. */
  public readonly abbreviation = this._hostState.timezoneAbbreviation;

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

        this._hostState.setTimezone(zone);

        this._service
          .getTimezoneByName(zone)
          .then((res) => {
            const instant = this._service.toUtcInstant(res);

            // Payload que não permite calcular o instante vale tanto quanto
            // uma falha de rede: melhor o relógio local, avisado, do que uma
            // hora deslocada por palpite.
            if (instant) this._hostState.syncClock(instant);
            else this._hostState.fallbackToDeviceClock();
          })
          // Sem isso o horário congela no do navegador, exibido sob o rótulo de
          // outro fuso — errado sem parecer errado.
          .catch(() => this._hostState.fallbackToDeviceClock());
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
