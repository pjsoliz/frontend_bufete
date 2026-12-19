import { TipoEscrito } from '../../core/models/redaccion.model';

export type Intencion = 'analizar' | 'redactar' | 'preguntar' | 'revisar' | 'dictamen' | 'informe_cliente' | 'estrategia' | 'nuevo_asunto';

/** Cuántos documentos hacen falta: `uno` exacto (el primero que se elija), `opcional` o `ninguno`. */
export type DocumentosNecesarios = 'uno' | 'opcional' | 'ninguno';

export interface AccionRapida {
  clave: Intencion;
  etiqueta: string;
  icono: string;
  /** Explicación breve, en lenguaje claro, que se muestra al elegir el chip. */
  ayuda: string;
  /** Texto del botón de enviar mientras esta acción está activa. */
  boton: string;
  necesitaCaso: boolean;
  documentos: DocumentosNecesarios;
  /** Si el cuadro de texto sirve como indicaciones para la IA. */
  usaTexto: boolean;
  placeholder: string;
  /** Tipo de escrito fijo (Dictamen, Informe…); `redactar` deja elegirlo. */
  tipoEscrito?: TipoEscrito;
}

/** Todas las acciones que el servidor entiende (las ocultas siguen funcionando si otra pieza las pide). */
const TODAS_LAS_ACCIONES: ReadonlyArray<AccionRapida> = [
  {
    clave: 'analizar', etiqueta: 'Analizar documento', icono: 'file-search', boton: 'Analizar',
    ayuda: 'Adjunta (clip) el documento que recibiste y pulsa Analizar. Busco plazos, errores y cómo responder.',
    necesitaCaso: true, documentos: 'uno', usaTexto: false, placeholder: 'No hace falta escribir nada: adjunta el documento y pulsa Analizar.'
  },
  {
    clave: 'redactar', etiqueta: 'Redactar escrito', icono: 'pen-line', boton: 'Redactar',
    ayuda: '¿Qué documento quieres redactar? Elige una respuesta o un escrito inicial y adjunta los documentos que sirvan de base. Si quieres, escribe indicaciones (sin nombres ni números personales).',
    necesitaCaso: true, documentos: 'opcional', usaTexto: true, placeholder: 'Indicaciones para el escrito (opcional). Por ejemplo: destacar el interés superior de los hijos.'
  },
  {
    clave: 'revisar', etiqueta: 'Revisar como juez', icono: 'shield-check', boton: 'Revisar',
    ayuda: 'Un juez, un abogado contrario y un catedrático revisan con ojo crítico el documento que adjuntes y te dicen qué corregir.',
    necesitaCaso: true, documentos: 'uno', usaTexto: false, placeholder: 'No hace falta escribir nada: adjunta el documento y pulsa Revisar.'
  },
  {
    clave: 'dictamen', etiqueta: 'Dictamen', icono: 'scale', boton: 'Preparar dictamen', tipoEscrito: 'dictamen',
    ayuda: 'Dictamen jurídico interno del caso. Adjunta los documentos en que se apoya y, si quieres, escribe indicaciones.',
    necesitaCaso: true, documentos: 'opcional', usaTexto: true, placeholder: 'Indicaciones para el dictamen (opcional).'
  },
  {
    clave: 'informe_cliente', etiqueta: 'Informe para el cliente', icono: 'file-text', boton: 'Preparar informe', tipoEscrito: 'informe_cliente',
    ayuda: 'Informe de viabilidad en lenguaje claro para tu cliente. Adjunta los documentos que correspondan.',
    necesitaCaso: true, documentos: 'opcional', usaTexto: true, placeholder: 'Indicaciones para el informe (opcional).'
  },
  {
    clave: 'estrategia', etiqueta: 'Estrategia probatoria', icono: 'clipboard-list', boton: 'Preparar estrategia', tipoEscrito: 'estrategia_probatoria',
    ayuda: 'Qué probar, con qué medios, riesgos y lista de comprobación. Adjunta los documentos del caso que ya tengas.',
    necesitaCaso: true, documentos: 'opcional', usaTexto: true, placeholder: 'Indicaciones para la estrategia (opcional).'
  },
  {
    clave: 'nuevo_asunto', etiqueta: 'Nuevo asunto', icono: 'file-plus', boton: 'Analizar',
    ayuda: 'Adjunta la demanda o el documento del asunto. Preparo cliente, caso y cita para que los confirmes con un clic.',
    necesitaCaso: false, documentos: 'uno', usaTexto: false, placeholder: 'No hace falta escribir nada: adjunta el documento y pulsa Analizar.'
  },
  {
    clave: 'preguntar', etiqueta: 'Preguntar', icono: 'message-square', boton: 'Preguntar',
    ayuda: 'Consulta sobre Derecho de Familia boliviano. Si eliges un caso, tendré en cuenta sus documentos revisados.',
    necesitaCaso: false, documentos: 'ninguno', usaTexto: true, placeholder: 'Escribe tu consulta… (Enter para enviar, Shift + Enter para otra línea)'
  }
];

/** Acciones rápidas visibles en la interfaz: analizar, redactar, revisar como juez y preguntar. */
export const ACCIONES_RAPIDAS: ReadonlyArray<AccionRapida> = ['analizar', 'redactar', 'revisar', 'preguntar']
  .map((c) => TODAS_LAS_ACCIONES.find((a) => a.clave === c))
  .filter((a): a is AccionRapida => !!a);

export const SUGERENCIAS: ReadonlyArray<{ texto: string; intencion: Intencion | null; tipoEscrito?: TipoEscrito }> = [
  { texto: 'Analiza la demanda que adjunto', intencion: 'analizar' },
  { texto: 'Redacta la contestación', intencion: 'redactar', tipoEscrito: 'contestacion' },
  { texto: '¿Qué plazos tengo?', intencion: null },
  { texto: 'Redacta un escrito inicial', intencion: 'redactar' },
  { texto: 'Revisa mi borrador como lo haría un juez', intencion: 'revisar' }
];

export function accionDe(clave: Intencion | null): AccionRapida | null {
  return clave ? TODAS_LAS_ACCIONES.find((a) => a.clave === clave) ?? null : null;
}

export const ES_REDACCION = (i: Intencion | null): boolean => i === 'redactar' || i === 'dictamen' || i === 'informe_cliente' || i === 'estrategia';
