import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { environment } from '../../../environments/environment';

export interface Cliente {
  id: string;
  nombreCompleto: string;
}

export interface Abogado {
  id: string;
  nombreCompleto: string;
}

export interface AreaDerecho {
  id: string;
  nombre: string;
}

export interface TipoCita {
  id: string;
  nombre: string;
}

export interface TipoCaso {
  id: string;
  nombre: string;
}

export interface Oficina {
  id: string;
  nombre: string;
  direccion?: string;
  telefono?: string;
}

export interface Cita {
  id: string;
  /** Caso al que está vinculada la cita; null si no tiene. */
  casoId?: string | null;
  fecha: Date;
  hora: string;
  cliente: Cliente;
  abogado: Abogado;
  areaDerecho: AreaDerecho;
  tipoCita?: TipoCita;
  tipoCaso: TipoCaso;
  oficina?: Oficina;
  descripcion?: string;
  notasAdicionales?: string;
  estado: 'pendiente' | 'confirmada' | 'completada' | 'cancelada' | 'no_asistio';
  urgencia: 'alta' | 'media' | 'baja';
  origen?: 'chatbot' | 'panel_web' | 'presencial';
  telefonoContacto?: string;
  recordatorioEnviado: boolean;
  createdAt: Date;
  updatedAt: Date;
  motivoCancelacion?: string;
}

export interface CitaCreate {
  fecha: string;
  hora: string;
  clienteId: string;
  abogadoId?: string;
  areaDerechoId: string;
  tipoCitaId?: string;
  tipoCasoId: string;
  oficinaId?: string;
  descripcion?: string;
  notasAdicionales?: string;
  urgencia: 'alta' | 'media' | 'baja';
  origen?: 'chatbot' | 'panel_web' | 'presencial';
  telefonoContacto?: string;
  /** Opcional al crear; al editar, `null` desliga la cita del caso. */
  casoId?: string | null;
}

interface PersonaRaw {
  id: string;
  nombreCompleto?: string;
  nombre?: string;
  apellido?: string;
}

type CitaRaw = Omit<Cita, 'abogado' | 'cliente'> & {
  abogado?: PersonaRaw;
  cliente?: PersonaRaw;
};

@Injectable({
  providedIn: 'root'
})
export class CitasService {
  private apiUrl = `${environment.apiUrl}/citas`;
  private http = inject(HttpClient);

  private construirNombreCompleto(obj?: PersonaRaw): string {
    if (!obj) return 'Sin nombre';
    if (obj.nombreCompleto) return obj.nombreCompleto;
    if (obj.nombre && obj.apellido) return `${obj.nombre} ${obj.apellido}`;
    return obj.nombre || obj.apellido || 'Sin nombre';
  }

  private transformarCita(cita: CitaRaw): Cita {
    return {
      ...cita,
      abogado: cita.abogado
        ? { ...cita.abogado, nombreCompleto: this.construirNombreCompleto(cita.abogado) }
        : { id: '', nombreCompleto: 'Sin abogado' },
      cliente: cita.cliente
        ? { ...cita.cliente, nombreCompleto: this.construirNombreCompleto(cita.cliente) }
        : { id: '', nombreCompleto: 'Sin cliente' }
    };
  }

  private normalizarFecha(fecha: string | Date): string {
    if (typeof fecha === 'string') {
      if (/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return fecha;
      return this.dateToString(new Date(fecha));
    }
    return this.dateToString(fecha);
  }

  private dateToString(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  /** Sin filtro trae todas; con rango, el backend filtra por fecha (y por abogado si es admin). */
  getCitas(filtro?: { fechaInicio: string; fechaFin: string; abogadoId?: string }): Observable<Cita[]> {
    let params = new HttpParams();
    if (filtro) {
      params = params.set('fechaInicio', filtro.fechaInicio).set('fechaFin', filtro.fechaFin);
      if (filtro.abogadoId) params = params.set('abogadoId', filtro.abogadoId);
    }
    return this.http.get<CitaRaw[]>(this.apiUrl, { params }).pipe(
      map(citas => citas.map(cita => this.transformarCita(cita)))
    );
  }

  getCitaById(id: string): Observable<Cita> {
    return this.http.get<CitaRaw>(`${this.apiUrl}/${id}`).pipe(
      map(cita => this.transformarCita(cita))
    );
  }

  createCita(cita: CitaCreate): Observable<Cita> {
    const citaNormalizada = {
      ...cita,
      fecha: this.normalizarFecha(cita.fecha)
    };
    return this.http.post<CitaRaw>(this.apiUrl, citaNormalizada).pipe(
      map(c => this.transformarCita(c))
    );
  }

  updateCita(id: string, cita: Partial<CitaCreate>): Observable<Cita> {
    const citaNormalizada = {
      ...cita,
      ...(cita.fecha && { fecha: this.normalizarFecha(cita.fecha) })
    };
    return this.http.put<CitaRaw>(`${this.apiUrl}/${id}`, citaNormalizada).pipe(
      map(c => this.transformarCita(c))
    );
  }

  deleteCita(id: string): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }

  cambiarEstado(
    id: string,
    estado: 'pendiente' | 'confirmada' | 'completada' | 'cancelada' | 'no_asistio',
    motivoCancelacion?: string
  ): Observable<Cita> {
    const body: { estado: string; motivoCancelacion?: string } = { estado };
    if (estado === 'cancelada' && motivoCancelacion) {
      body.motivoCancelacion = motivoCancelacion;
    }
    return this.http.patch<CitaRaw>(`${this.apiUrl}/${id}/estado`, body).pipe(
      map(c => this.transformarCita(c))
    );
  }

  confirmarCita(id: string): Observable<Cita> {
    return this.cambiarEstado(id, 'confirmada');
  }

  cancelarCita(id: string, motivoCancelacion?: string): Observable<Cita> {
    return this.cambiarEstado(id, 'cancelada', motivoCancelacion);
  }

  completarCita(id: string): Observable<Cita> {
    return this.cambiarEstado(id, 'completada');
  }

  getCitasPorCliente(clienteId: string): Observable<Cita[]> {
    return this.http.get<CitaRaw[]>(`${this.apiUrl}/cliente/${clienteId}`).pipe(
      map(citas => citas.map(cita => this.transformarCita(cita)))
    );
  }

  getCitasPorAbogado(abogadoId: string): Observable<Cita[]> {
    return this.http.get<CitaRaw[]>(`${this.apiUrl}/abogado/${abogadoId}`).pipe(
      map(citas => citas.map(cita => this.transformarCita(cita)))
    );
  }

  getCitasPorFecha(fecha: string): Observable<Cita[]> {
    return this.http.get<CitaRaw[]>(`${this.apiUrl}/fecha/${fecha}`).pipe(
      map(citas => citas.map(cita => this.transformarCita(cita)))
    );
  }
}
