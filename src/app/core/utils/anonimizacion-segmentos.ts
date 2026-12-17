import { EntidadAnonimizada } from '../models/anonimizacion.model';

export interface SegmentoOriginal {
  texto: string;
  inicio: number;
  fin: number;
  entidad: EntidadAnonimizada | null;
}

export interface SegmentoAnonimo {
  texto: string;
  categoria: string | null;
}

/** Quita los corchetes del seudónimo: "[PERSONA_1]" -> "PERSONA_1". */
export function seudonimoLegible(seudonimo: string): string {
  return seudonimo.replace(/^\[|\]$/g, '');
}

/** Parte el texto original en tramos planos y tramos con entidad. Ignora entidades fuera de rango o solapadas. */
export function segmentarOriginal(texto: string, entidades: readonly EntidadAnonimizada[]): SegmentoOriginal[] {
  const ordenadas = [...entidades].sort((a, b) => a.inicio - b.inicio || b.fin - a.fin);
  const segmentos: SegmentoOriginal[] = [];
  let cursor = 0;
  for (const e of ordenadas) {
    if (e.inicio < cursor || e.fin <= e.inicio || e.fin > texto.length) continue;
    if (e.inicio > cursor) {
      segmentos.push({ texto: texto.slice(cursor, e.inicio), inicio: cursor, fin: e.inicio, entidad: null });
    }
    segmentos.push({ texto: texto.slice(e.inicio, e.fin), inicio: e.inicio, fin: e.fin, entidad: e });
    cursor = e.fin;
  }
  if (cursor < texto.length) {
    segmentos.push({ texto: texto.slice(cursor), inicio: cursor, fin: texto.length, entidad: null });
  }
  return segmentos;
}

/** Separa los seudónimos `[CATEGORIA_n]` (o `[FECHA_n (AAAA)]`) del texto anonimizado. */
export function segmentarAnonimo(texto: string): SegmentoAnonimo[] {
  const segmentos: SegmentoAnonimo[] = [];
  const patron = /\[([A-Z_]+)_\d+(?: \(\d{4}\))?\]/g;
  let cursor = 0;
  let m: RegExpExecArray | null;
  while ((m = patron.exec(texto)) !== null) {
    if (m.index > cursor) segmentos.push({ texto: texto.slice(cursor, m.index), categoria: null });
    segmentos.push({ texto: m[0], categoria: m[1] });
    cursor = m.index + m[0].length;
  }
  if (cursor < texto.length) segmentos.push({ texto: texto.slice(cursor), categoria: null });
  return segmentos;
}

/**
 * Convierte un punto del DOM (nodo + desplazamiento de una selección) en posición dentro del texto
 * original, usando data-inicio / data-fin de cada tramo. Devuelve null si el punto cae fuera del texto.
 */
export function posicionEnOriginal(nodo: Node, desplazamiento: number): number | null {
  const elemento = nodo instanceof Element ? nodo : nodo.parentElement;
  const tramo = elemento?.closest<HTMLElement>('[data-inicio]') ?? null;
  if (tramo && tramo.contains(nodo)) {
    const base = Number(tramo.dataset['inicio']);
    if (nodo.nodeType === Node.TEXT_NODE) return base + desplazamiento;
    return desplazamiento === 0 ? base : Number(tramo.dataset['fin']);
  }
  if (nodo instanceof Element) {
    const siguiente = nodo.childNodes[desplazamiento];
    if (siguiente instanceof HTMLElement && siguiente.dataset['inicio'] !== undefined) {
      return Number(siguiente.dataset['inicio']);
    }
    const previo = nodo.childNodes[desplazamiento - 1];
    if (previo instanceof HTMLElement && previo.dataset['fin'] !== undefined) {
      return Number(previo.dataset['fin']);
    }
  }
  return null;
}
