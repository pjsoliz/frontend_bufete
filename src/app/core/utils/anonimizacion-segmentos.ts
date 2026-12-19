import { CATEGORIAS_ANONIMIZACION, CategoriaRiesgo, EntidadAnonimizada, RiesgoAnonimizacion, infoCategoria } from '../models/anonimizacion.model';

export interface SegmentoOriginal {
  texto: string;
  inicio: number;
  fin: number;
  entidad: EntidadAnonimizada | null;
}

export interface SegmentoAnonimo {
  texto: string;
  categoria: string | null;
  /** Presente si el tramo es un posible dato personal sin anonimizar. */
  riesgo?: CategoriaRiesgo;
  /** Riesgo completo al que pertenece el tramo (un riesgo puede partirse en varios tramos). */
  riesgoRef?: RiesgoAnonimizacion;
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
 * Como `segmentarAnonimo`, pero marca además los riesgos (posiciones sobre `texto`). Se ignoran los
 * riesgos inválidos o que se solapen con otro; si un riesgo cubre un seudónimo, el seudónimo manda.
 */
export function segmentarAnonimoConRiesgos(texto: string, riesgos: readonly RiesgoAnonimizacion[]): SegmentoAnonimo[] {
  const base = segmentarAnonimo(texto);
  if (riesgos.length === 0) return base;
  const limpios: RiesgoAnonimizacion[] = [];
  const ordenados = [...riesgos]
    .filter((r) => r.inicio >= 0 && r.fin > r.inicio && r.fin <= texto.length)
    .sort((a, b) => a.inicio - b.inicio || b.fin - a.fin);
  for (const r of ordenados) {
    if (limpios.length === 0 || r.inicio >= limpios[limpios.length - 1].fin) limpios.push(r);
  }
  const resultado: SegmentoAnonimo[] = [];
  let pos = 0;
  let idx = 0;
  for (const seg of base) {
    const a = pos;
    const b = pos + seg.texto.length;
    pos = b;
    if (seg.categoria !== null) {
      resultado.push(seg);
      continue;
    }
    while (idx < limpios.length && limpios[idx].fin <= a) idx++;
    let cursor = a;
    for (let i = idx; i < limpios.length && limpios[i].inicio < b; i++) {
      const ini = Math.max(limpios[i].inicio, cursor);
      const fin = Math.min(limpios[i].fin, b);
      if (ini > cursor) resultado.push({ texto: texto.slice(cursor, ini), categoria: null });
      resultado.push({ texto: texto.slice(ini, fin), categoria: null, riesgo: limpios[i].categoria, riesgoRef: limpios[i] });
      cursor = fin;
    }
    if (cursor < b) resultado.push({ texto: texto.slice(cursor, b), categoria: null });
  }
  return resultado;
}

/** Busca `texto` en el original y devuelve el primer resultado que no se cruce con una entidad. */
export function buscarFueraDeEntidades(
  original: string,
  texto: string,
  entidades: readonly EntidadAnonimizada[]
): { inicio: number; fin: number } | null {
  if (!texto.trim()) return null;
  let desde = 0;
  for (;;) {
    const i = original.indexOf(texto, desde);
    if (i < 0) return null;
    const fin = i + texto.length;
    if (!entidades.some((e) => i < e.fin && fin > e.inicio)) return { inicio: i, fin };
    desde = i + 1;
  }
}

/**
 * Selecciona en el DOM el tramo [inicio, fin) del texto original (dentro de un único tramo plano),
 * lo centra en el contenedor con scroll y devuelve true si lo logró.
 */
export function seleccionarEnOriginal(contenedor: HTMLElement, inicio: number, fin: number): boolean {
  const tramos = Array.from(contenedor.querySelectorAll<HTMLElement>('[data-inicio]'));
  const tramo = tramos.find((t) => Number(t.dataset['inicio']) <= inicio && fin <= Number(t.dataset['fin']));
  const nodo = tramo?.firstChild;
  if (!tramo || !nodo || nodo.nodeType !== Node.TEXT_NODE) return false;
  const base = Number(tramo.dataset['inicio']);
  const rango = document.createRange();
  rango.setStart(nodo, inicio - base);
  rango.setEnd(nodo, fin - base);
  const sel = window.getSelection();
  sel?.removeAllRanges();
  sel?.addRange(rango);
  const caja = contenedor.getBoundingClientRect();
  const destino = rango.getBoundingClientRect();
  contenedor.scrollTop += destino.top - caja.top - caja.height / 3;
  contenedor.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  return true;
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

/** Rango de la selección actual del navegador sobre el texto original, sin espacios en los bordes; null si no hay. */
export function rangoSeleccionadoEnOriginal(texto: string): { inicio: number; fin: number } | null {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return null;
  const rango = sel.getRangeAt(0);
  const a = posicionEnOriginal(rango.startContainer, rango.startOffset);
  const b = posicionEnOriginal(rango.endContainer, rango.endOffset);
  if (a === null || b === null) return null;
  let inicio = Math.min(a, b);
  let fin = Math.max(a, b);
  while (inicio < fin && /\s/.test(texto[inicio])) inicio++;
  while (fin > inicio && /\s/.test(texto[fin - 1])) fin--;
  return fin > inicio ? { inicio, fin } : null;
}

/** Resumen por categoría de lo anonimizado (solo categorías con al menos un dato), con su tono de resaltado. */
export function leyendaCobertura(cobertura: Record<string, number>): { categoria: string; etiqueta: string; matiz: number; total: number }[] {
  const conocidas = CATEGORIAS_ANONIMIZACION.map((c) => c.valor as string);
  const extra = Object.keys(cobertura).filter((k) => !conocidas.includes(k));
  return [...conocidas, ...extra]
    .filter((k) => (cobertura[k] ?? 0) > 0)
    .map((k) => ({ categoria: k, ...infoCategoria(k), total: cobertura[k] }));
}
