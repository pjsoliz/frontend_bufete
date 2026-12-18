import { CategoriaRiesgo, RiesgoAnonimizacion } from '../models/anonimizacion.model';

/** Categorías de riesgo que el usuario puede descartar como «no es un dato personal». */
const DESCARTABLES: readonly CategoriaRiesgo[] = ['NOMBRE_PROBABLE', 'NOMBRE_DICCIONARIO'];

export function esDescartable(riesgo: RiesgoAnonimizacion): boolean {
  return DESCARTABLES.includes(riesgo.categoria);
}

export function textoDeRiesgo(textoAnonimo: string, riesgo: RiesgoAnonimizacion): string {
  return textoAnonimo.slice(riesgo.inicio, riesgo.fin);
}

/** Textos distintos de los riesgos, para mostrarlos en una confirmación. */
export function textosDistintos(textoAnonimo: string, riesgos: readonly RiesgoAnonimizacion[]): string[] {
  return [...new Set(riesgos.map((r) => textoDeRiesgo(textoAnonimo, r).trim()))];
}
