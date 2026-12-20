/** Etapas del proceso, en orden. Deben coincidir con las del backend. */
export const ETAPAS = [
  { clave: 'inicio', nombre: 'Recepción en despacho' },
  { clave: 'demanda_presentada', nombre: 'Demanda presentada' },
  { clave: 'admision', nombre: 'Admisión de la demanda' },
  { clave: 'citacion', nombre: 'Citación' },
  { clave: 'contestacion', nombre: 'Contestación' },
  { clave: 'audiencia_preliminar', nombre: 'Audiencia preliminar' },
  { clave: 'audiencia_complementaria', nombre: 'Audiencia complementaria / prueba' },
  { clave: 'sentencia', nombre: 'Sentencia' },
  { clave: 'apelacion', nombre: 'Apelación' },
  { clave: 'ejecucion', nombre: 'Ejecución y cumplimiento' },
  { clave: 'archivo', nombre: 'Archivo' }
] as const;

export type EtapaProcesal = (typeof ETAPAS)[number]['clave'];

/** Nombre legible de una etapa; si la clave no se conoce (dato antiguo), se devuelve tal cual. */
export function nombreEtapa(clave: string | null | undefined): string {
  if (!clave) return '-';
  return ETAPAS.find(e => e.clave === clave)?.nombre ?? clave;
}
