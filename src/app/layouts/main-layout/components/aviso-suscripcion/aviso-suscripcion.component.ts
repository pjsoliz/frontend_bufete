import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { MiCuentaService } from '../../../../core/services/mi-cuenta.service';
import { StorageService } from '../../../../core/services/storage.service';

/** Se avisa a los 7, 3 y 1 días. Cerrar un aviso lo oculta hasta el siguiente. */
const HITOS = [1, 3, 7];
const CLAVE = 'aviso-suscripcion';

/** Franja sobre la página cuando la suscripción está por vencer o ya venció. */
@Component({
  standalone: true,
  selector: 'app-aviso-suscripcion',
  imports: [DatePipe, RouterLink, LucideAngularModule],
  templateUrl: './aviso-suscripcion.component.html',
  styleUrl: './aviso-suscripcion.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AvisoSuscripcionComponent {
  private readonly cuenta = inject(MiCuentaService);
  private readonly storage = inject(StorageService);
  private readonly cerrado = signal(this.storage.getItem(CLAVE));

  readonly suscripcion = this.cuenta.suscripcion;
  /** Identifica el aviso de este vencimiento; null si todavía faltan más de 7 días. */
  private readonly hito = computed(() => {
    const s = this.suscripcion();
    const dias = s?.diasRestantes ?? -1;
    const hito = HITOS.find(h => dias <= h);
    return s && dias >= 0 && hito ? `${s.venceEl}|${hito}` : null;
  });
  readonly porVencer = computed(() => this.hito() !== null && this.hito() !== this.cerrado());
  readonly cuando = computed(() => {
    const dias = this.suscripcion()?.diasRestantes ?? 0;
    return dias === 0 ? 'vence hoy' : dias === 1 ? 'vence mañana' : `vence en ${dias} días`;
  });

  constructor() { this.cuenta.cargar(); }

  cerrar(): void {
    const hito = this.hito();
    if (!hito) return;
    this.storage.setItem(CLAVE, hito);
    this.cerrado.set(hito);
  }
}
