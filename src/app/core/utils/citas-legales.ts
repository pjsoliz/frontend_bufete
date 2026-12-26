const MOTIVOS: Readonly<Record<string, string>> = {
  formato_no_reconocido: 'no se reconoce la norma o el artículo',
  norma_no_encontrada: 'esa norma no está en el corpus legal del sistema',
  articulo_no_encontrado: 'ese artículo no existe en la norma'
};

/** Por qué una cita no se pudo verificar, en palabras. */
export function motivoLegible(motivo: string): string {
  return MOTIVOS[motivo] ?? motivo.replace(/_/g, ' ');
}

/** «Ley 603, art. 109»; si el documento cita la norma sin artículo (la IA devuelve vacío o 0), solo la norma. */
export function citaLegible(norma: string, articulo: string): string {
  return /[1-9]/.test(articulo) ? `${norma}, art. ${articulo}` : `${norma} (sin artículo indicado)`;
}
