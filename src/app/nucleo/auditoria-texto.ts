/** Convierte los registros técnicos de auditoría en frases comprensibles para personas sin conocimientos de programación. */

const VERBOS: Record<string, string> = {
  crear: 'Creó', modificar: 'Modificó', eliminar: 'Eliminó', validar: 'Validó', desactivar: 'Desactivó',
  registrar: 'Registró', ingresar: 'Inició sesión', login: 'Inició sesión', fallo_login: 'Intento fallido de inicio de sesión',
};

/** Frase completa "qué se hizo" según la acción y el elemento afectado. */
const FRASES: Record<string, string> = {
  'crear bloqueo': 'Bloqueó un espacio', 'eliminar bloqueo': 'Quitó el bloqueo de un espacio',
  'modificar regla_espacio': 'Cambió las reglas de uso de un espacio',
  'validar usuario': 'Revisó la solicitud de una cuenta', 'desactivar usuario': 'Desactivó una cuenta de residente',
  'crear espacio': 'Creó un espacio', 'modificar espacio': 'Modificó los datos de un espacio',
  'registrar dano': 'Registró un daño en un espacio',
  'ingresar sesion': 'Inició sesión', 'fallo_login sesion': 'Intento fallido de inicio de sesión',
  'bloquear sesion': 'Cuenta bloqueada por intentos fallidos',
  'consultar reserva': 'Consultó quién reservó los espacios',
};

const ENTIDADES: Record<string, string> = {
  bloqueo: 'bloqueo', regla_espacio: 'reglas de uso', usuario: 'cuenta', espacio: 'espacio', dano: 'daño', reserva: 'reserva',
};

const CAMPOS: Record<string, string> = {
  nombre: 'Nombre', espacio: 'Espacio', motivo: 'Motivo', correo: 'Correo', resultado: 'Resultado', reserva: 'Reserva',
  detalle: 'Detalle', max_reservas_semana: 'Reservas por semana', anticipacion_min_horas: 'Anticipación mínima (horas)',
  intento: 'Intento número', minutos: 'Minutos de bloqueo', desde: 'Desde', hasta: 'Hasta',
  anticipacion_max_dias: 'Anticipación máxima (días)', plazo_cancelacion_horas: 'Plazo para cancelar (horas antes)',
  hora_inicio: 'Hora de apertura', hora_fin: 'Hora de cierre', duracion_bloque_min: 'Duración de cada bloque (minutos)',
  capacidad: 'Capacidad', tipo: 'Tipo', activo: 'Visible para reservar', descripcion: 'Descripción',
};

const mayuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const etiqueta = (k: string) => CAMPOS[k] ?? mayuscula(k.replace(/_/g, ' '));

function valor(v: unknown): string {
  if (v === null || v === undefined || v === '') return 'sin dato';
  if (typeof v === 'boolean') return v ? 'sí' : 'no';
  if (typeof v === 'string' && /^\d{2}:\d{2}(:\d{2})?$/.test(v)) return v.slice(0, 5);
  if (typeof v === 'object') return Object.entries(v as Record<string, unknown>).map(([k, x]) => `${etiqueta(k)}: ${valor(x)}`).join(', ');
  return String(v);
}

export function textoAccion(accion: string, entidad: string): string {
  const frase = FRASES[`${accion} ${entidad}`];
  if (frase) return frase;
  const verbo = VERBOS[accion] ?? mayuscula(accion.replace(/_/g, ' '));
  const ent = ENTIDADES[entidad] ?? entidad.replace(/_/g, ' ');
  return VERBOS[accion] === 'Inició sesión' ? verbo : `${verbo} ${ent}`;
}

export function textoDetalle(accion: string, entidad: string, detalle: unknown): string {
  if (detalle === null || detalle === undefined || detalle === '') return '';
  if (typeof detalle !== 'object') return String(detalle);
  const d = detalle as Record<string, unknown>;
  const partes: string[] = [];

  if (d['espacio'] !== undefined) partes.push(`Espacio: ${valor(d['espacio'])}`);
  if (d['nombre'] !== undefined) partes.push(`Espacio: ${valor(d['nombre'])}`);
  if (d['reserva'] !== undefined) partes.push(`Reserva: ${valor(d['reserva'])}`);
  if (d['correo'] !== undefined) partes.push(`Cuenta: ${valor(d['correo'])}`);
  if (d['resultado'] !== undefined) partes.push(`Resultado: solicitud ${valor(d['resultado'])}`);
  if (d['motivo'] !== undefined) partes.push(`Motivo: ${valor(d['motivo'])}`);
  if (entidad === 'dano' && d['detalle'] !== undefined) partes.push(`Descripción del daño: ${valor(d['detalle'])}`);

  const anterior = d['anterior'] as Record<string, unknown> | undefined;
  const nuevo = d['nuevo'] as Record<string, unknown> | undefined;
  if (anterior && nuevo && typeof anterior === 'object' && typeof nuevo === 'object') {
    const cambios = Object.keys(anterior).filter((k) => k in nuevo && String(anterior[k]) !== String(nuevo[k]))
      .map((k) => `${etiqueta(k)}: de ${valor(anterior[k])} a ${valor(nuevo[k])}`);
    if (cambios.length) partes.push(`Cambios → ${cambios.join('; ')}`);
    else partes.push(`Valores guardados → ${valor(nuevo)}`);
  }

  // Cualquier otro dato que no se haya mostrado arriba
  const mostrados = new Set(['espacio', 'nombre', 'reserva', 'correo', 'resultado', 'motivo', 'anterior', 'nuevo']);
  if (entidad === 'dano') mostrados.add('detalle');
  for (const [k, v] of Object.entries(d)) if (!mostrados.has(k)) partes.push(`${etiqueta(k)}: ${valor(v)}`);

  return partes.join(' · ');
}
