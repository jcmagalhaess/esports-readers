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

  private readonly _loadingList = toSignal(this._service.loadingList$, { initialValue: false });
  private readonly _loadingByName = toSignal(this._service.loadingByName$, { initialValue: false });

  public readonly loading = computed(() => this._loadingList() || this._loadingByName());

  public ngOnInit(): void {
    this._service
      .getTimezoneList()
      .then((res) => this.timezoneList.set(res))
      .catch((err) => console.error(err));

    // `startWith` garante que o horário exibido seja o do fuso padrão, e não o do navegador.
    this.timezone.valueChanges
      .pipe(startWith(this.timezone.value), takeUntilDestroyed(this._destroyRef))
      .subscribe((zone) => {
        if (!zone) return;

        this._service
          .getTimezoneByName(zone)
          .then((res) => this.currentLocalTime.set(new Date(res.currentLocalTime)))
          .catch((err) => console.error(err));
      });
  }

  public formatedLabel(label: string | null) {
    if (!label) return '';

    return label.replace('_', ' ');
  }
}
