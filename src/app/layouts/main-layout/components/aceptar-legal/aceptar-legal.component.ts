import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { EMPTY, catchError, filter, map } from 'rxjs';
import { AuthService } from '../../../../core/services/auth.service';
import { EstadoAceptacion, LegalService } from '../../../../core/services/legal.service';
import { ModalComponent } from '../../../../shared/modal/modal.component';

/** Página que sigue abierta sin aceptar: quien no está de acuerdo puede descargar o borrar sus datos. */
const SIEMPRE_ABIERTA = '/mi-suscripcion';

/** Pide aceptar los textos legales vigentes. No se puede cerrar: se acepta, se sale o se va a «Mi suscripción». */
@Component({
  standalone: true,
  selector: 'app-aceptar-legal',
  imports: [RouterLink, LucideAngularModule, ModalComponent],
  templateUrl: './aceptar-legal.component.html',
  styleUrl: './aceptar-legal.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AceptarLegalComponent {
  private readonly legal = inject(LegalService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly ruta = toSignal(
    this.router.events.pipe(filter(e => e instanceof NavigationEnd), map(e => e.urlAfterRedirects)),
    { initialValue: this.router.url }
  );

  private readonly estado = signal<EstadoAceptacion | null>(null);
  readonly abierto = computed(() => !!this.estado()?.pendiente && !this.ruta().startsWith(SIEMPRE_ABIERTA));
  readonly leido = signal(false);
  readonly enviando = signal(false);
  readonly error = signal('');

  constructor() { this.consultar(); }

  aceptar(): void {
    const huella = this.estado()?.huella;
    if (!huella || !this.leido() || this.enviando()) return;
    this.enviando.set(true);
    this.error.set('');
    this.legal.aceptar(huella).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => { this.enviando.set(false); this.estado.set(null); },
      error: (e: HttpErrorResponse) => {
        this.enviando.set(false);
        if (e.status === 409) { this.leido.set(false); this.consultar(); }
        this.error.set(e.status === 409 ? 'Los textos acaban de cambiar. Léelos de nuevo, por favor.' : 'No se pudo guardar. Inténtalo de nuevo.');
      }
    });
  }

  salir(): void {
    this.auth.logout();
    this.router.navigate(['/auth/login']);
  }

  /** Si la consulta falla no se bloquea a nadie: se pedirá la próxima vez. */
  private consultar(): void {
    this.legal.estado().pipe(catchError(() => EMPTY), takeUntilDestroyed(this.destroyRef)).subscribe(e => this.estado.set(e));
  }
}
