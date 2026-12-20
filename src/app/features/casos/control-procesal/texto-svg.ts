/** Parte un texto en líneas de hasta `max` caracteres (por palabras) para escribirlo dentro de un SVG. */
export function partirTexto(texto: string, max: number, maxLineas: number): string[] {
  const lineas: string[] = [];
  let actual = '';
  for (const palabra of texto.split(/\s+/)) {
    const prueba = actual ? `${actual} ${palabra}` : palabra;
    if (prueba.length <= max || !actual) {
      actual = prueba;
    } else {
      lineas.push(actual);
      actual = palabra;
    }
  }
  if (actual) lineas.push(actual);
  if (lineas.length > maxLineas) {
    const resto = lineas.splice(maxLineas - 1).join(' ');
    lineas.push(resto.length > max ? `${resto.slice(0, max - 1)}…` : resto);
  }
  return lineas;
}

/** Recorta un texto con puntos suspensivos si pasa de `max` caracteres. */
export function recortar(texto: string, max: number): string {
  return texto.length > max ? `${texto.slice(0, Math.max(max - 1, 1))}…` : texto;
}
