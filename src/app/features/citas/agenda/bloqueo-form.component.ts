import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { BloqueosService } from '../../../core/services/bloqueos.service';
import { Abogado } from '../../../core/services/abogados.service';
import { BloqueoConflicto, BloqueoCrear, CitaAfectada } from '../../../core/models/bloqueo.model';
import { hoyBolivia } from '../../../core/utils/fechas';

/** Modal «Bloquear horario»: rango de fechas, todo el día u horas, y motivo opcional. */
@Component({
  standalone: true,
  selector: 'app-bloqueo-form',
  imports: [DatePipe, ReactiveFormsModule, LucideAngularModule],
  templateUrl: './bloqueo-form.component.html',
  styleUrl: './bloqueo-form.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class BloqueoFormComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(BloqueosService);
  private readonly destroyRef = inject(DestroyRef);

  readonly esAdmin = input(false);
  readonly abogados = input<Abogado[]>([]);
  readonly abogadoId = input('');
  readonly fecha = input(hoyBolivia());
  readonly cerrar = output<void>();
  readonly guardado = output<void>();

  readonly motivos = ['Vacaciones', 'Audiencia externa', 'Emergencia', 'Personal'];
  readonly horas = Array.from({ length: 13 }, (_, i) => `${String(7 + i).padStart(2, '0')}:00`);
  readonly minimo = hoyBolivia();

  readonly enviando = signal(false);
  readonly error = signal('');
  readonly conflictos = signal<CitaAfectada[] | null>(null);
  readonly todoElDia = signal(true);

  readonly form = this.fb.nonNullable.group({
    abogadoId: [''],
    fechaInicio: ['', Validators.required],
    fechaFin: ['', Validators.required],
    todoElDia: [true],
    horaInicio: ['08:00'],
    horaFin: ['12:00'],
    motivo: ['']
  });

  ngOnInit(): void {
    this.form.patchValue({ fechaInicio: this.fecha(), fechaFin: this.fecha(), abogadoId: this.abogadoId() });
    this.form.controls.todoElDia.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(v => this.todoElDia.set(v));
    // Si cambia algo, el aviso de citas ya no corresponde: se vuelve a comprobar antes de poder forzar.
    this.form.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.conflictos.set(null));
  }

  elegirMotivo(m: string): void {
    this.form.patchValue({ motivo: m });
  }

  enviar(forzar = false): void {
    const v = this.form.getRawValue();
    if (this.form.invalid || v.fechaFin < v.fechaInicio) {
      this.error.set('Revise las fechas: «hasta» no puede ser anterior a «desde».');
      return;
    }
    if (!v.todoElDia && v.horaFin <= v.horaInicio) {
      this.error.set('La hora final debe ser posterior a la inicial.');
      return;
    }
    const datos: BloqueoCrear = { fechaInicio: v.fechaInicio, fechaFin: v.fechaFin };
    if (!v.todoElDia) { datos.horaInicio = v.horaInicio; datos.horaFin = v.horaFin; }
    if (v.motivo.trim()) datos.motivo = v.motivo.trim();
    if (this.esAdmin() && v.abogadoId) datos.abogadoId = v.abogadoId;
    if (forzar) datos.forzar = true;

    this.enviando.set(true);
    this.error.set('');
    this.service.crear(datos).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => { this.enviando.set(false); this.guardado.emit(); },
      error: (e: HttpErrorResponse) => {
        this.enviando.set(false);
        const cuerpo = e.error as Partial<BloqueoConflicto> & { message?: string | string[] } | null;
        if (e.status === 409 && cuerpo?.codigo === 'bloqueo_con_citas') {
          this.conflictos.set(cuerpo.citas ?? []);
          return;
        }
        const msg = cuerpo?.message;
        this.error.set(Array.isArray(msg) ? msg.join(', ') : msg ?? 'No se pudo crear el bloqueo. Intente de nuevo.');
      }
    });
  }
}
