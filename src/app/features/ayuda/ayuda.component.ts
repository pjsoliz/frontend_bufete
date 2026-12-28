import { Component, computed, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { LucideAngularModule } from 'lucide-angular';
import { AuthService } from '../../core/services/auth.service';
import { PASOS_ADMIN, PASOS_INICIO, SECCIONES, SECCIONES_ADMIN, SeccionAyuda, normalizar } from './ayuda.datos';

@Component({
  standalone: true,
  selector: 'app-ayuda',
  imports: [LucideAngularModule],
  templateUrl: './ayuda.component.html',
  styleUrls: ['./ayuda.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AyudaComponent {
  private readonly esAdmin = inject(AuthService).isAdmin();
  readonly pasos = this.esAdmin ? PASOS_ADMIN : PASOS_INICIO;
  private readonly todas = this.esAdmin ? [...SECCIONES_ADMIN, ...SECCIONES.filter(s => s.id === 'configuracion')] : [...SECCIONES];
  readonly busqueda = signal('');

  /** Secciones con solo las preguntas que coinciden con el buscador (título o respuesta). */
  readonly secciones = computed<SeccionAyuda[]>(() => {
    const q = normalizar(this.busqueda().trim());
    if (!q) return this.todas;
    return this.todas
      .map(s => ({ ...s, preguntas: s.preguntas.filter(p => normalizar(p.pregunta + ' ' + p.respuesta).includes(q)) }))
      .filter(s => s.preguntas.length > 0);
  });
  readonly buscando = computed(() => this.busqueda().trim().length > 0);

  buscar(valor: string): void { this.busqueda.set(valor); }
}
