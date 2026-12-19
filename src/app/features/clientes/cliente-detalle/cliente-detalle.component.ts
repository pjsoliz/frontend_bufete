import { Component, OnInit, inject, input, output, signal, computed, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { ClientesService, Cliente } from '../../../core/services/clientes.service';
import { AuthService } from '../../../core/services/auth.service';
import { SwalService } from '../../../core/services/swal.service';
import { LucideAngularModule } from 'lucide-angular';
import { etiquetaEstadoCivil } from '../../../core/models/cliente.model';
import { fechaParaMostrar } from '../../../core/utils/fechas';

const PLATAFORMA_TEXTOS: Record<string, string> = {
  whatsapp: 'WhatsApp',
  telegram: 'Telegram',
  panel_web: 'Panel Web'
};

const PLATAFORMA_CLASES: Record<string, string> = {
  whatsapp: 'badge-whatsapp',
  telegram: 'badge-telegram',
  panel_web: 'badge-panel'
};

@Component({
  standalone: true,
  selector: 'app-cliente-detalle',
  imports: [CommonModule, RouterModule, LucideAngularModule],
  templateUrl: './cliente-detalle.component.html',
  styleUrls: ['./cliente-detalle.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ClienteDetalleComponent implements OnInit {
  private router = inject(Router);
  private clientesService = inject(ClientesService);
  private swal = inject(SwalService);
  readonly esAdmin = inject(AuthService).isAdmin();

  /** Enlazado desde la ruta (`withComponentInputBinding`) o pasado por el modal de la lista. */
  readonly id = input<string | undefined>(undefined);
  /** En un modal no se navega: se emiten `cerrar` y `guardado`. */
  readonly enModal = input(false);
  readonly cerrar = output<void>();
  readonly guardado = output<void>();
  readonly editar = output<string>();

  readonly cliente = signal<Cliente | null>(null);
  readonly loading = signal(true);
  readonly errorMessage = signal('');

  readonly iniciales = computed(() => {
    const c = this.cliente();
    if (!c) return '?';
    const palabras = c.nombreCompleto.trim().split(' ');
    return palabras.length >= 2
      ? palabras[0].charAt(0).toUpperCase() + palabras[1].charAt(0).toUpperCase()
      : c.nombreCompleto.charAt(0).toUpperCase();
  });

  readonly cedula = computed(() => {
    const c = this.cliente();
    return c?.ci ? `${c.ci}${c.ciExtension ? ' ' + c.ciExtension : ''}` : 'No registrada';
  });
  readonly nacimiento = computed(() => {
    const f = this.cliente()?.fechaNacimiento;
    return f ? fechaParaMostrar(f).toLocaleDateString('es-ES', { year: 'numeric', month: 'long', day: 'numeric' }) : 'No registrada';
  });
  readonly estadoCivil = computed(() => etiquetaEstadoCivil(this.cliente()?.estadoCivil));

  readonly clienteIdCorto = computed(() => this.cliente()?.id?.substring(0, 8) ?? '');

  ngOnInit(): void {
    const id = this.id();
    if (id) this.cargarCliente(id);
  }

  cargarCliente(id: string): void {
    this.loading.set(true);
    this.clientesService.getClienteById(id).subscribe({
      next: (cliente) => {
        this.cliente.set(cliente ?? null);
        if (!cliente) this.errorMessage.set('Cliente no encontrado');
        this.loading.set(false);
      },
      error: (error: { status: number }) => {
        this.errorMessage.set(error.status === 404 ? 'Cliente no encontrado' : 'Error al cargar el cliente');
        this.loading.set(false);
      }
    });
  }

  volver(): void {
    if (this.enModal()) this.cerrar.emit();
    else this.router.navigate(['/clientes']);
  }

  editarCliente(): void {
    const c = this.cliente();
    if (!c) return;
    if (this.enModal()) this.editar.emit(c.id);
    else this.router.navigate(['/clientes/editar', c.id]);
  }

  eliminarCliente(): void {
    const c = this.cliente();
    if (!c) return;
    this.swal.confirmDelete(
      '¿Eliminar cliente?',
      `Se eliminará a "${c.nombreCompleto}" permanentemente.`
    ).then(confirmado => {
      if (confirmado) {
        this.clientesService.deleteCliente(c.id).subscribe({
          next: () => {
            this.swal.toast('Cliente eliminado exitosamente');
            if (this.enModal()) this.guardado.emit();
            else this.router.navigate(['/clientes']);
          },
          error: (error: { status: number; error?: { message?: string } }) => {
            if (error.status === 400 && error.error?.message) {
              this.swal.error('No se puede eliminar', error.error.message);
            } else {
              this.swal.error('Error', 'No se pudo eliminar. Puede que tenga citas asociadas.');
            }
          }
        });
      }
    });
  }

  getPlataformaTexto(plataforma?: string): string {
    return PLATAFORMA_TEXTOS[plataforma ?? ''] ?? 'Desconocido';
  }

  getPlataformaClass(plataforma?: string): string {
    return PLATAFORMA_CLASES[plataforma ?? ''] ?? 'badge-default';
  }

  formatearFecha(fecha?: Date): string {
    if (!fecha) return '-';
    return new Date(fecha).toLocaleDateString('es-ES', {
      weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
    });
  }

  formatearFechaCorta(fecha?: Date): string {
    if (!fecha) return '-';
    return new Date(fecha).toLocaleDateString('es-ES', {
      year: 'numeric', month: 'short', day: 'numeric'
    });
  }

  formatearTelefono(telefono: string | null | undefined): string {
    if (!telefono) return 'Sin teléfono';
    return telefono.length === 8 ? `${telefono.slice(0, 4)}-${telefono.slice(4)}` : telefono;
  }

  copiarAlPortapapeles(texto: string, campo: string): void {
    navigator.clipboard.writeText(texto).then(() => {
      this.swal.toast(`${campo} copiado al portapapeles`, 'info');
    });
  }

  enviarWhatsApp(): void {
    const c = this.cliente();
    if (c?.telefono) window.open(`https://wa.me/591${c.telefono.replace(/\D/g, '')}`, '_blank');
  }

  enviarEmail(): void {
    const c = this.cliente();
    if (c?.email) window.location.href = `mailto:${c.email}`;
  }
}
