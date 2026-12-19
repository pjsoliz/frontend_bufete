/** Qué muestra el modal de una lista: la ficha de un registro, su edición o un alta nueva. */
export interface EstadoFicha {
  modo: 'ver' | 'editar' | 'nuevo';
  id?: string;
}

/** Título del modal según el modo y el nombre de la entidad (p. ej. «cliente»). */
export function tituloFicha(f: EstadoFicha | null, entidad: string, articulo: 'el' | 'la' = 'el'): string {
  if (!f) return '';
  if (f.modo === 'nuevo') return articulo === 'la' ? `Nueva ${entidad}` : `Nuevo ${entidad}`;
  return f.modo === 'editar' ? `Editar ${entidad}` : `Ficha de${articulo === 'la' ? ' la' : 'l'} ${entidad}`;
}

/** Tamaño estándar: ficha de lectura `lg`, formulario `md` (el caso es siempre `xl`, ver `esCaso`). */
export function tamanoFicha(f: EstadoFicha | null, esCaso = false): 'md' | 'lg' | 'xl' {
  if (esCaso) return 'xl';
  return f?.modo === 'ver' ? 'lg' : 'md';
}
