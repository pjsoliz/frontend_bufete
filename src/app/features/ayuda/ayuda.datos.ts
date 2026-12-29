export interface Pregunta { pregunta: string; respuesta: string; }
export interface SeccionAyuda { id: string; titulo: string; icono: string; preguntas: Pregunta[]; }

export const PASOS_INICIO: readonly { titulo: string; detalle: string }[] = [
  { titulo: 'Registra al cliente', detalle: 'En Clientes pulsa «Nuevo Cliente» y llena nombre y teléfono. Con eso basta; el resto lo puedes completar después.' },
  { titulo: 'Abre el caso', detalle: 'En Casos pulsa «Nuevo Caso», elige al cliente y el área del derecho. Indica juzgado y NUREJ cuando los tengas.' },
  { titulo: 'Sube los documentos', detalle: 'Dentro del caso, en Documentos, sube el PDF, Word o TXT. El sistema oculta los datos personales; tú lo compruebas y pulsas «He revisado este documento».' },
  { titulo: 'Agenda tus citas y plazos', detalle: 'En Citas elige una franja libre de la agenda. Los plazos y audiencias se registran en el control procesal del caso.' },
  { titulo: 'Revisa tus analíticas', detalle: 'En «Analíticas» ves lo que vence en los próximos 15 días y los casos que llevan tiempo sin movimiento.' }
];

export const SECCIONES: readonly SeccionAyuda[] = [
  { id: 'clientes', titulo: 'Clientes', icono: 'user', preguntas: [
    { pregunta: '¿Cómo registro un cliente nuevo?', respuesta: 'Entra a Clientes y pulsa «Nuevo Cliente». Nombre y teléfono (8 dígitos) son obligatorios. Si ya existe alguien parecido, el sistema te lo muestra: revisa si es la misma persona o pulsa «Crear igualmente».' },
    { pregunta: '¿Por qué un cliente aparece como inactivo?', respuesta: 'Es inactivo cuando no tiene casos abiertos. La lista pone primero a los clientes con actividad reciente; puedes filtrar por Activos o Inactivos.' },
    { pregunta: '¿Puedo ver los clientes de otro abogado?', respuesta: 'No, ni nadie los tuyos. Cada abogado ve solo sus clientes, casos y citas; el administrador de la plataforma tampoco puede abrirlos.' }
  ] },
  { id: 'casos', titulo: 'Casos', icono: 'briefcase', preguntas: [
    { pregunta: '¿Cómo creo un caso?', respuesta: 'En Casos pulsa «Nuevo Caso». Elige al cliente, escribe el título y el área del derecho. El código del caso (CASO-2026-0001) se asigna solo.' },
    { pregunta: '¿Qué significa la columna «Vence»?', respuesta: 'Es la fecha del próximo vencimiento del caso. Sale en rojo si ya pasó y en ámbar si faltan 7 días o menos. Puedes ordenar la lista por «Próximo vencimiento».' },
    { pregunta: '¿Qué documentos puedo subir?', respuesta: 'PDF con texto seleccionable, Word o TXT, de hasta 15 MB. Los PDF escaneados como foto no se pueden leer todavía.' }
  ] },
  { id: 'control', titulo: 'Control procesal', icono: 'scale', preguntas: [
    { pregunta: '¿Para qué sirve el control procesal?', respuesta: 'Muestra en qué etapa del proceso está el caso, desde la recepción en despacho hasta el archivo, y los plazos y audiencias pendientes.' },
    { pregunta: '¿Puedo volver a una etapa anterior?', respuesta: 'No. Las etapas solo avanzan, y se confirma cada paso desde el control procesal del caso. Así el historial siempre es fiel a lo ocurrido.' },
    { pregunta: '¿Qué es una actuación?', respuesta: 'Es un registro de lo que pasó en el caso: una notificación, una audiencia, un memorial presentado o una nota propia. Forman la línea de tiempo.' }
  ] },
  { id: 'agenda', titulo: 'Agenda y bloqueos', icono: 'calendar', preguntas: [
    { pregunta: '¿Cómo agendo una cita?', respuesta: 'En Citas haz clic en una franja libre o pulsa «Nueva Cita». Solo se permiten días hábiles y el horario de atención; el sistema rechaza dos citas a la misma hora.' },
    { pregunta: '¿Cómo bloqueo mi horario?', respuesta: 'En Citas pulsa «Bloquear horario» y elige el día y las horas (por ejemplo, una audiencia fuera de la oficina). Esas franjas ya no se pueden agendar. Para quitarlo, abre el bloqueo y elimínalo.' },
    { pregunta: '¿Qué vistas tiene la agenda?', respuesta: 'Semana, Mes, Día y Lista. En la Lista puedes buscar y filtrar por estado o fecha.' },
    { pregunta: '¿Qué hago con una cita que ya pasó?', respuesta: 'Márcala como completada o cancelada. Las citas pasadas sin resultado aparecen en «Analíticas» como pendientes.' }
  ] },
  { id: 'agente', titulo: 'Agente IA, anonimización y revisión', icono: 'bot', preguntas: [
    { pregunta: '¿Qué puede hacer el Agente?', respuesta: 'Responder consultas de derecho de familia, analizar un documento, elaborar borradores de memoriales y crear cliente, caso y cita a partir de un documento. Nunca crea ni envía nada sin que tú lo confirmes.' },
    { pregunta: '¿Se envían los datos de mis clientes a la IA?', respuesta: 'No. Antes de usar la IA, nombres, CI, teléfonos y direcciones se reemplazan por marcadores como [PERSONA_1]. Los datos reales se vuelven a poner solo al mostrarte el resultado.' },
    { pregunta: '¿Qué significa «Revisa antes de usar con IA»?', respuesta: 'El sistema encontró algo dudoso. Abre el documento, marca cada punto como «Es dato personal» o «No es dato personal» y pulsa «He revisado este documento».' },
    { pregunta: '¿Por qué una cita de ley sale en rojo?', respuesta: '«No verificado» significa que esa norma no está en la base de leyes del sistema. Compruébala siempre antes de usarla en un escrito.' },
    { pregunta: '¿Puedo presentar el borrador tal cual?', respuesta: 'No. Todo borrador debe ser revisado y firmado por un abogado. Los plazos que calcula la IA hay que verificarlos.' },
    { pregunta: '¿Qué datos puedo usar si aparece el aviso «Modo de prueba»?', respuesta: 'Solo documentos ficticios. En ese modo la IA usa un nivel gratuito y nunca deben subirse datos reales de clientes.' }
  ] },
  { id: 'analiticas', titulo: 'Analíticas', icono: 'chart-no-axes-combined', preguntas: [
    { pregunta: '¿Qué veo en Analíticas?', respuesta: 'Arriba, lo que vence en los próximos 15 días (plazos, audiencias y citas), los plazos vencidos, las citas sin resultado y los casos sin movimiento. Abajo, tus casos, citas y uso del asistente por periodo.' },
    { pregunta: '¿Qué es un caso sin movimiento?', respuesta: 'Un caso abierto que lleva varios días sin actuaciones ni cambios. Ábrelo desde la lista para ponerlo al día.' }
  ] },
  { id: 'mi-suscripcion', titulo: 'Mi suscripción y mis datos', icono: 'credit-card', preguntas: [
    { pregunta: '¿Qué pasa si no renuevo a tiempo?', respuesta: 'La IA se pausa al vencer. Durante 7 días sigues trabajando con todo lo demás; después la cuenta queda en solo lectura: consultas y exportas, pero no guardas cambios. No se borra nada y al renovar todo vuelve a funcionar.' },
    { pregunta: '¿Me avisarán antes de vencer?', respuesta: 'Sí: verás un aviso en el sistema 7, 3 y 1 días antes. Si la plataforma tiene activado el correo, también lo recibirás ahí.' },
    { pregunta: '¿Dónde leo los términos y la política de privacidad?', respuesta: 'En la pantalla de entrada, abajo: «Términos» y «Privacidad». Si cambian, se te pedirá aceptarlos de nuevo al entrar.' },
    { pregunta: '¿Cómo renuevo?', respuesta: 'En «Mi suscripción» está cómo pagar. Si renuevas antes de vencer no pierdes días: los meses se suman a los que te quedan.' },
    { pregunta: '¿Puedo llevarme mis datos?', respuesta: 'Sí, cuando quieras. En «Mi suscripción» pulsa «Descargar copia»: recibes un ZIP con tablas para Excel, tus documentos, los escritos en Word y las conversaciones.' },
    { pregunta: '¿Puedo borrar todos mis datos?', respuesta: 'Sí, en «Mi suscripción», con tu contraseña. Es definitivo: descarga antes una copia. Tu cuenta y tus pagos se conservan.' }
  ] },
  { id: 'configuracion', titulo: 'Configuración', icono: 'settings', preguntas: [
    { pregunta: '¿Cómo cambio mi contraseña?', respuesta: 'En Configuración, pestaña Seguridad, escribe la actual y la nueva (mínimo 10 caracteres). Al guardar se cerrará tu sesión y tendrás que entrar de nuevo.' },
    { pregunta: '¿Qué hago si olvidé mi contraseña?', respuesta: 'En la pantalla de entrada pulsa «¿Olvidaste tu contraseña?» y recibirás un enlace en tu correo. Si esa opción no aparece, pide al administrador un enlace de acceso; él nunca ve tu contraseña.' },
    { pregunta: '¿Cómo cambio mi nombre o correo?', respuesta: 'En Configuración, pestaña Perfil. Si el correo ya lo usa otra cuenta, el sistema te lo avisará.' },
    { pregunta: '¿Hay tema oscuro?', respuesta: 'Sí. En Configuración, pestaña Preferencias, puedes elegir el tema y dejar el menú lateral plegado.' }
  ] }
];

/** Ayuda del administrador: lleva las cuentas, no los expedientes. */
export const PASOS_ADMIN: readonly { titulo: string; detalle: string }[] = [
  { titulo: 'Crea la cuenta', detalle: 'En Cuentas pulsa «Nueva cuenta» y escribe el nombre y el correo del abogado.' },
  { titulo: 'Entrega el enlace', detalle: 'Copia el enlace de acceso y envíaselo. Vale una sola vez, durante 48 horas.' },
  { titulo: 'El abogado crea su contraseña', detalle: 'La escribe él al abrir el enlace. Tú no la ves en ningún momento.' },
  { titulo: 'Registra sus pagos', detalle: 'La cuenta empieza con 14 días de prueba. Cuando te pague, regístralo en Suscripciones y se suman los meses.' },
  { titulo: 'Sigue el uso', detalle: 'En Analíticas ves cuántas cuentas hay, quién entra y cuánto consume cada una de IA.' }
];

export const SECCIONES_ADMIN: readonly SeccionAyuda[] = [
  { id: 'cuentas', titulo: 'Cuentas', icono: 'users', preguntas: [
    { pregunta: '¿Puedo ver los casos o clientes de un abogado?', respuesta: 'No. Son información confidencial entre el abogado y sus clientes: el servidor te los niega aunque conozcas la dirección.' },
    { pregunta: '¿Cómo quito el acceso a quien no paga?', respuesta: 'A los 7 días de vencer queda sola en solo lectura. Para cortar del todo, en Cuentas pulsa «Suspender Acceso»: tampoco podrá descargar sus datos. Sale del sistema al momento y no se borra nada; al reactivar la cuenta encuentra todo como lo dejó.' },
    { pregunta: '¿Por qué no puedo eliminar una cuenta?', respuesta: 'Una cuenta con expedientes no se elimina, porque se perderían datos de clientes. Suspéndela, o pide al abogado que borre sus datos desde «Mi suscripción».' },
    { pregunta: 'Un abogado olvidó su contraseña, ¿qué hago?', respuesta: 'Si configuraste el correo, puede recuperarla solo desde la pantalla de entrada. Si no, en Cuentas pulsa la llave «Enlace de acceso» y envíale el enlace. Su contraseña anterior sigue valiendo hasta que lo use.' }
  ] },
  { id: 'seguridad', titulo: 'Seguridad de tu cuenta', icono: 'shield-check', preguntas: [
    { pregunta: '¿Cómo protejo mi cuenta de administrador?', respuesta: 'En Configuración, pestaña Seguridad, activa la verificación en dos pasos. Al entrar se pedirá, además de la contraseña, un código de tu teléfono.' },
    { pregunta: 'Perdí el teléfono con los códigos, ¿qué hago?', respuesta: 'Entra con uno de tus códigos de respaldo, desactiva la verificación y vuelve a activarla en el teléfono nuevo. Si tampoco los tienes, hay que quitarla desde el servidor.' }
  ] },
  { id: 'suscripciones', titulo: 'Suscripciones', icono: 'credit-card', preguntas: [
    { pregunta: '¿El sistema cobra solo?', respuesta: 'No. Cobras tú por QR, transferencia o efectivo y lo anotas con «Registrar pago». Los meses se suman al final de lo que ya tenía pagado.' },
    { pregunta: '¿Qué pasa cuando vence una suscripción?', respuesta: 'Se apaga la IA. Tras 7 días de gracia la cuenta queda en solo lectura: el abogado consulta y exporta lo suyo, pero no guarda cambios. Al registrar su pago vuelve a la normalidad.' },
    { pregunta: '¿Cómo cambio precios o el cupo de IA?', respuesta: 'En Suscripciones pulsa «Planes y precios». El cupo nuevo vale desde ese momento y los pagos ya registrados no cambian.' },
    { pregunta: 'Registré mal un pago, ¿qué hago?', respuesta: 'Abre «Pagos» en su fila y anula el último. La suscripción vuelve a como estaba y la anulación queda en el historial.' }
  ] },
  { id: 'analiticas', titulo: 'Analíticas', icono: 'chart-no-axes-combined', preguntas: [
    { pregunta: '¿Qué significa «En uso»?', respuesta: 'Cuentas activas que entraron al menos una vez en los últimos 30 días.' },
    { pregunta: '¿Qué son los tokens?', respuesta: 'La unidad con la que se mide y cobra la IA. Unos 1.000 tokens equivalen a unas 750 palabras, sumando lo que se envía y lo que responde.' }
  ] }
];

/** Quita tildes y pasa a minúsculas para buscar sin importar acentos. */
export function normalizar(texto: string): string {
  return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}
