import { Component, computed, signal, ChangeDetectionStrategy } from '@angular/core';
import { LucideAngularModule } from 'lucide-angular';
import { PASOS_INICIO, SECCIONES, SeccionAyuda, normalizar } from './ayuda.datos';

@Component({
  standalone: true,
  selector: 'app-ayuda',
  imports: [LucideAngularModule],
  templateUrl: './ayuda.component.html',
  styleUrls: ['./ayuda.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AyudaComponent {
  readonly pasos = PASOS_INICIO;
  readonly busqueda = signal('');

  /** Secciones con solo las preguntas que coinciden con el buscador (título o respuesta). */
  readonly secciones = computed<SeccionAyuda[]>(() => {
    const q = normalizar(this.busqueda().trim());
    if (!q) return [...SECCIONES];
    return SECCIONES
      .map(s => ({ ...s, preguntas: s.preguntas.filter(p => normalizar(p.pregunta + ' ' + p.respuesta).includes(q)) }))
      .filter(s => s.preguntas.length > 0);
  });
  readonly buscando = computed(() => this.busqueda().trim().length > 0);

  buscar(valor: string): void { this.busqueda.set(valor); }
}
