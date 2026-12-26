/** Catálogos del cliente (coinciden con `EXTENSIONES_CI` y `ESTADOS_CIVILES` del backend). */

export const EXTENSIONES_CI: ReadonlyArray<string> = ['LP', 'CB', 'SC', 'OR', 'PT', 'CH', 'TJ', 'BE', 'PD'];

export type EstadoCivil = 'soltero' | 'casado' | 'divorciado' | 'viudo' | 'union_libre';

export const ESTADOS_CIVILES: ReadonlyArray<{ valor: EstadoCivil; etiqueta: string }> = [
  { valor: 'soltero', etiqueta: 'Soltero/a' },
  { valor: 'casado', etiqueta: 'Casado/a' },
  { valor: 'divorciado', etiqueta: 'Divorciado/a' },
  { valor: 'viudo', etiqueta: 'Viudo/a' },
  { valor: 'union_libre', etiqueta: 'Unión libre' }
];

export type FiltroEstadoCliente = 'todos' | 'activos' | 'inactivos' | 'archivados';

export function etiquetaEstadoCivil(valor: string | null | undefined): string {
  return ESTADOS_CIVILES.find((e) => e.valor === valor)?.etiqueta ?? '';
}
