import { TipoEscrito } from '../../../core/models/redaccion.model';

export type Resultado = 'hecho' | 'confirmar';

/** Valores al pulsar enviar: la conversación puede cambiar de caso en pantalla mientras la petición sigue en curso. */
export interface Contexto {
  caso: string;
  admision: string;
  documentoIds: string[];
  tipo: TipoEscrito;
  texto: string;
}
