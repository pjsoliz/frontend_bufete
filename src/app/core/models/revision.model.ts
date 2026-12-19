import { CitaVerificada } from './redaccion.model';

/** Revisión crítica (10B): tres revisores independientes y un coordinador que clasifica los hallazgos. */

export type EstadoRevision = 'en_curso' | 'completado' | 'fallido';
export type Revisor = 'catedratico' | 'abogado_contrario' | 'juez';
export type SeveridadHallazgo = 'rojo' | 'amarillo' | 'verde';

export interface HallazgoRevision {
  descripcion: string;
  revisores: Revisor[];
  severidad: SeveridadHallazgo;
  fragmento?: string;
  sugerencia: string;
}

export interface ResultadoRevision {
  resumen: string;
  hallazgos: HallazgoRevision[];
  fortalezas: string[];
  veredicto: string;
}

export interface ConteoSeveridades {
  rojo: number;
  amarillo: number;
  verde: number;
}

export interface ProgresoRevision {
  etapa: 'revisando' | 'terminado';
  /** Estado de la tarea del revisor; null si ya no existe. */
  tareaEstado: string | null;
}

export interface RevisionVista {
  id: string;
  casoId: string;
  /** Exactamente uno de los dos es null. */
  borradorId: string | null;
  documentoId: string | null;
  estado: EstadoRevision;
  errorCodigo: string | null;
  progreso: ProgresoRevision;
  resultado: ResultadoRevision | null;
  /** Hallazgos por severidad; null mientras no haya resultado. */
  conteo: ConteoSeveridades | null;
  citas: CitaVerificada[];
  advertencias: string[];
  createdAt: string;
  updatedAt: string;
}

/** Fila del listado de revisiones de un borrador o de un documento. */
export interface RevisionResumen {
  id: string;
  estado: EstadoRevision;
  origen: 'borrador' | 'documento';
  borradorId: string | null;
  documentoId: string | null;
  conteo: ConteoSeveridades | null;
  createdAt: string;
}

/** Se indica exactamente uno de `borradorId` y `documentoId`; `huella` solo al confirmar un borrador editado a mano. */
export interface NuevaRevision {
  borradorId?: string;
  documentoId?: string;
  huella?: string;
}

export const REVISOR: Record<Revisor, string> = {
  catedratico: 'Catedrático',
  abogado_contrario: 'Abogado contrario',
  juez: 'Juez'
};

export const SEVERIDAD: Record<SeveridadHallazgo, { etiqueta: string; ayuda: string; clase: string }> = {
  rojo: { etiqueta: 'Importante', ayuda: 'Coinciden los revisores: conviene corregirlo.', clase: 'badge-danger' },
  amarillo: { etiqueta: 'Comprobar', ayuda: 'Lo señalan algunos revisores: compruébalo.', clase: 'badge-warning' },
  verde: { etiqueta: 'Forma', ayuda: 'Detalles de redacción o coherencia.', clase: 'badge-success' }
};

export const ORDEN_SEVERIDAD: ReadonlyArray<SeveridadHallazgo> = ['rojo', 'amarillo', 'verde'];
