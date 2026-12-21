/** Bloqueo de agenda de un abogado (vacaciones, audiencia externa, emergencia...). */
export interface Bloqueo {
  id: string;
  abogadoId: string;
  /** 'YYYY-MM-DD' */
  fechaInicio: string;
  fechaFin: string;
  /** 'HH:mm'; null si el bloqueo es de todo el día. Con `todoElDia=false` se aplica a cada día del rango. */
  horaInicio: string | null;
  horaFin: string | null;
  todoElDia: boolean;
  motivo: string | null;
  createdAt: string;
}

export interface BloqueoCrear {
  fechaInicio: string;
  fechaFin: string;
  horaInicio?: string;
  horaFin?: string;
  motivo?: string;
  /** Solo admin. */
  abogadoId?: string;
  /** Reenvío tras el 409: bloquea aunque haya citas superpuestas (no se cancelan). */
  forzar?: boolean;
}

/** Cita pendiente o confirmada que se superpone con el bloqueo que se intenta crear. */
export interface CitaAfectada {
  id: string;
  fecha: string;
  hora: string;
  cliente: string;
}

/** Cuerpo del 409 al crear un bloqueo sobre citas existentes. */
export interface BloqueoConflicto {
  codigo: 'bloqueo_con_citas';
  citas: CitaAfectada[];
}
