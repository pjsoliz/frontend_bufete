import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { LucideAngularModule } from 'lucide-angular';
import { RiesgoAnonimizacion } from '../../../core/models/anonimizacion.model';
import { esDescartable, textoDeRiesgo, textosDistintos } from '../../../core/utils/anonimizacion-riesgos';
import { SwalService } from '../../../core/services/swal.service';

/** Aviso de posibles datos personales sin anonimizar y acciones sobre el riesgo elegido. */
@Component({
  standalone: true,
  selector: 'app-riesgos-aviso',
  imports: [LucideAngularModule],
  templateUrl: './riesgos-aviso.component.html',
  styleUrls: ['./riesgos-aviso.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class RiesgosAvisoComponent {
  private swal = inject(SwalService);

  readonly riesgos = input.required<RiesgoAnonimizacion[]>();
  readonly textoAnonimo = input.required<string>();
  readonly activo = input<RiesgoAnonimizacion | null>(null);
  readonly aviso = input('');
  readonly trabajando = input(false);

  readonly localizar = output<string>();
  readonly descartar = output<RiesgoAnonimizacion[]>();
  readonly cerrar = output<void>();

  readonly descartables = computed(() => this.riesgos().filter(esDescartable));
  readonly soloDescartables = computed(() => this.descartables().length === this.riesgos().length);

  /** El riesgo elegido solo vale si sigue existiendo con las mismas posiciones. */
  readonly elegido = computed(() => {
    const a = this.activo();
    return a ? this.riesgos().find((r) => r.inicio === a.inicio && r.fin === a.fin) ?? null : null;
  });
  readonly textoElegido = computed(() => {
    const r = this.elegido();
    return r ? textoDeRiesgo(this.textoAnonimo(), r) : '';
  });
  readonly elegidoDescartable = computed(() => {
    const r = this.elegido();
    return r !== null && esDescartable(r);
  });

  async descartarTodos(): Promise<void> {
    const lista = this.descartables();
    const textos = textosDistintos(this.textoAnonimo(), lista).map((t) => `• ${t}`).join('\n');
    const ok = await this.swal.confirm(
      `¿Descartar ${lista.length} nombres probables?`,
      `Confirma que ninguno es un nombre de persona:\n${textos}`,
      'Sí, ninguno es un nombre'
    );
    if (ok) this.descartar.emit(lista);
  }
}
