import { ChangeDetectionStrategy, Component, computed, effect, inject, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { map, startWith } from 'rxjs';
import { LucideAngularModule } from 'lucide-angular';
import { CitaConfirmar } from '../../../../core/models/admision.model';
import { PasosAdmisionEstado } from './pasos-admision.state';

interface ValoresCita { crear: boolean; fecha: string; hora: string; tipoCitaId: string; descripcion: string; areaDerechoId: string; tipoCasoId: string; }
const texto = (v: string): string | undefined => (v.trim() ? v.trim() : undefined);

/** Paso 3 (opcional): agendar una cita con fecha, hora y tipo. Si se omitió el caso, la cita pide también área y tipo de caso. */
@Component({
  standalone: true,
  selector: 'app-paso-cita',
  imports: [ReactiveFormsModule, LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './admision.css',
  template: `
    <section class="pa-paso" aria-labelledby="pci-titulo">
      <div class="pa-cabecera">
        <h5 id="pci-titulo" class="pa-titulo titulo-icono"><i-lucide name="calendar" [size]="16"></i-lucide><span>Paso 3 · Cita (opcional)</span></h5>
        @if (estado.cita()) { <span class="badge badge-success">Lista</span> } @else if (estado.citaIncompleta()) { <span class="badge badge-warning">Faltan datos</span> }
      </div>
      <form [formGroup]="form" class="pa-rejilla" novalidate>
        <label class="pa-fila pa-ancha"><input type="checkbox" formControlName="crear" /><span>Agendar una cita con este cliente</span></label>
        @if (valor().crear) {
          <div class="form-group"><label class="form-label" for="pci-fecha"><i-lucide name="calendar" [size]="16"></i-lucide><span>Fecha</span></label>
            <input id="pci-fecha" type="date" class="form-control" formControlName="fecha" /></div>
          <div class="form-group"><label class="form-label" for="pci-hora"><i-lucide name="clock" [size]="16"></i-lucide><span>Hora</span></label>
            <input id="pci-hora" type="time" class="form-control" formControlName="hora" /></div>
          <div class="form-group pa-ancha"><label class="form-label" for="pci-tipo-cita"><i-lucide name="tag" [size]="16"></i-lucide><span>Tipo de cita</span></label>
            <select id="pci-tipo-cita" class="form-control" formControlName="tipoCitaId">
              <option value="">Elige un tipo…</option>
              @for (t of estado.tiposCita(); track t.id) { <option [value]="t.id">{{ t.nombre }}</option> }
            </select></div>
          @if (estado.pideAreaTipo()) {
            <p class="pa-nota pa-ancha"><i-lucide name="info" [size]="13"></i-lucide> La cita necesita el área y el tipo de caso (el caso no los tiene o no se guardará).</p>
            <div class="form-group"><label class="form-label" for="pci-area"><i-lucide name="book" [size]="16"></i-lucide><span>Área del derecho</span></label>
              <select id="pci-area" class="form-control" formControlName="areaDerechoId" (change)="alCambiarArea()">
                <option value="">Elige un área…</option>
                @for (a of estado.areas(); track a.id) { <option [value]="a.id">{{ a.nombre }}</option> }
              </select></div>
            <div class="form-group"><label class="form-label" for="pci-tipo-caso"><i-lucide name="tag" [size]="16"></i-lucide><span>Tipo de caso</span></label>
              <select id="pci-tipo-caso" class="form-control" formControlName="tipoCasoId">
                <option value="">Elige un tipo…</option>
                @for (t of tiposFiltrados(); track t.id) { <option [value]="t.id">{{ t.nombre }}</option> }
              </select></div>
          }
          <div class="form-group pa-ancha"><label class="form-label" for="pci-motivo"><i-lucide name="message-square" [size]="16"></i-lucide><span>Motivo</span></label>
            <input id="pci-motivo" class="form-control" formControlName="descripcion" autocomplete="off" /></div>
        }
      </form>
    </section>
  `
})
export class PasoCitaComponent {
  readonly estado = inject(PasosAdmisionEstado);
  private fb = inject(FormBuilder).nonNullable;

  readonly form = this.fb.group({
    crear: [false], fecha: [''], hora: [''], tipoCitaId: [''], descripcion: [''], areaDerechoId: [''], tipoCasoId: ['']
  });
  readonly valor = toSignal(this.form.valueChanges.pipe(startWith(null), map((): ValoresCita => this.form.getRawValue())), { requireSync: true });
  readonly tiposFiltrados = computed(() => this.estado.tiposDelArea(this.valor().areaDerechoId));

  constructor() {
    effect(() => {
      const c = this.estado.propuesta()?.cita;
      if (!c) return;
      untracked(() => this.form.patchValue({ fecha: c.fechaSugerida, hora: c.horaSugerida.slice(0, 5), tipoCitaId: c.tipoCitaId ?? '',
        descripcion: c.descripcion, areaDerechoId: c.areaDerechoId ?? '', tipoCasoId: c.tipoCasoId ?? '' }));
    });
    effect(() => {
      const v = this.valor();
      const sinCaso = this.estado.pideAreaTipo();
      const pideTipoCita = this.estado.tiposCita().length > 0;
      untracked(() => this.publicar(v, sinCaso, pideTipoCita));
    });
  }

  alCambiarArea(): void {
    if (!this.tiposFiltrados().some((t) => t.id === this.valor().tipoCasoId)) this.form.patchValue({ tipoCasoId: '' });
  }

  private publicar(v: ValoresCita, sinCaso: boolean, pideTipoCita: boolean): void {
    if (!v.crear) {
      this.estado.cita.set(null);
      this.estado.citaIncompleta.set(false);
      return;
    }
    const completa = !!v.fecha && !!v.hora && (!pideTipoCita || !!v.tipoCitaId) && (!sinCaso || (!!v.areaDerechoId && !!v.tipoCasoId));
    this.estado.citaIncompleta.set(!completa);
    if (!completa) return this.estado.cita.set(null);
    const cita: CitaConfirmar = { fecha: v.fecha, hora: v.hora, urgencia: this.estado.propuesta()?.cita.urgencia ?? 'media' };
    if (v.tipoCitaId) cita.tipoCitaId = v.tipoCitaId;
    if (texto(v.descripcion)) cita.descripcion = texto(v.descripcion);
    if (sinCaso) Object.assign(cita, { areaDerechoId: v.areaDerechoId, tipoCasoId: v.tipoCasoId });
    this.estado.cita.set(cita);
  }
}
