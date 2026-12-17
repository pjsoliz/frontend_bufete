import { AjusteAgregar } from '../models/anonimizacion.model';

const MAX_AGREGADO = 500;
const MAX_PALABRAS_PERSONA = 6;
const MAX_CARACTERES_PERSONA = 80;

/** Mismas reglas que el servidor, para avisar antes de llamar. Devuelve el problema o null. */
export function validarAgregado(textoOriginal: string, a: AjusteAgregar): string | null {
  const texto = textoOriginal.slice(a.inicio, a.fin);
  if ((texto.match(/[\p{L}\p{N}]/gu) ?? []).length < 2) return 'Selecciona al menos 2 letras o números.';
  if (texto.length > MAX_AGREGADO) return `La selección es demasiado larga (máximo ${MAX_AGREGADO} caracteres).`;
  if ((a.categoria === 'PERSONA' || a.categoria === 'MENOR')
    && (texto.trim().split(/\s+/).length > MAX_PALABRAS_PERSONA || texto.length > MAX_CARACTERES_PERSONA)) {
    return `Un nombre de persona o menor admite como máximo ${MAX_PALABRAS_PERSONA} palabras y ${MAX_CARACTERES_PERSONA} caracteres. Selecciona solo el nombre.`;
  }
  return null;
}
