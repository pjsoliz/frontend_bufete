import { HttpResponse } from '@angular/common/http';

/** Filas por página en los listados de casos y clientes. */
export const POR_PAGINA = 20;

/** Una página de un listado y cuántas filas hay en total. */
export interface Listado<T> {
  filas: T[];
  total: number;
}

/** El servidor devuelve las filas en el cuerpo y el total en `X-Total-Count`. */
export function comoListado<T>(r: HttpResponse<T[]>): Listado<T> {
  const filas = r.body ?? [];
  return { filas, total: Number(r.headers.get('X-Total-Count') ?? filas.length) };
}
