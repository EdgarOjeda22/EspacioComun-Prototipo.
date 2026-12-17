/**
 * PROTOTIPO · Servidor simulado.
 * Reemplaza a la API (FastAPI + PostgreSQL) con datos en memoria, para mostrar la aplicación sin backend.
 * Las pantallas, rutas y servicios son los mismos del proyecto; solo cambia quién responde a /api.
 * Los datos de ejemplo son los de backend/app/datos_ejemplo.py. Al recargar la página se reinician
 * (la sesión se conserva mientras la pestaña esté abierta).
 */
import { HttpErrorResponse, HttpInterceptorFn, HttpRequest, HttpResponse } from '@angular/common/http';
import { delay, Observable, of, throwError } from 'rxjs';
import { hoy, isoChile, lunesDe, sumarDias, textoHora, ZONA } from './fechas';

type Rol = 'residente' | 'conserje' | 'administrador' | 'comite';
interface Usuario {
  id: string; nombre: string; correo: string; telefono: string | null; rol: Rol;
  tipo_residente: 'propietario' | 'arrendatario' | null; consentimiento_en: string;
  eliminacion_solicitada_en: string | null; torre: string | null; numero: string | null;
  estado: 'activo' | 'pendiente' | 'desactivado';
}
interface Regla {
  hora_inicio: string; hora_fin: string; duracion_bloque_min: number; anticipacion_min_horas: number;
  anticipacion_max_dias: number; max_reservas_semana: number; plazo_cancelacion_horas: number;
}
interface Espacio extends Regla {
  id: string; nombre: string; tipo: string; capacidad: number; descripcion: string | null; foto_url: string | null; activo: boolean;
}
interface Sol { nombre: string; rut: string; telefono: string; }
interface Reserva {
  id: string; codigo: string; espacio_id: string; dep: string; inicio: string; fin: string;
  estado: 'confirmada' | 'cancelada' | 'usada' | 'inasistencia'; creada_por: 'residente' | 'conserje'; sol: Sol;
  entrega_en: string | null; devolucion_en: string | null; dano: boolean; dano_detalle: string | null;
  foto_clave: string | null; conserje: string | null; creada_en: string; recordatorio_enviado: boolean;
}
interface Bloqueo { id: string; espacio_id: string; inicio: string; fin: string; motivo: string; }
interface Espera {
  id: string; espacio_id: string; inicio: string; fin: string; dep: string;
  estado: 'en_espera' | 'notificada' | 'asignada' | 'vencida'; plazo_hasta: string | null; orden: number;
}
interface Auditoria { id: number; fecha_hora: string; usuario: string; accion: string; entidad: string; detalle: unknown; }

const HORA = 3_600_000;
const DIA = 24 * HORA;
const fmtDia = new Intl.DateTimeFormat('en-CA', { timeZone: ZONA, year: 'numeric', month: '2-digit', day: '2-digit' });
const diaDe = (iso: string): string => fmtDia.format(new Date(iso));
const ahora = (): number => Date.now();
const iso = (ms: number): string => new Date(ms).toISOString();

// ───────────────────────────── Datos de ejemplo ─────────────────────────────
const u = (rol: Rol, nombre: string, correo: string, torre: string | null, numero: string | null,
  tipo: Usuario['tipo_residente'], estado: Usuario['estado'] = 'activo', telefono: string | null = null): Usuario => ({
  id: `u-${correo.split('@')[0]}`, nombre, correo, telefono, rol, tipo_residente: tipo, estado, torre, numero,
  consentimiento_en: iso(ahora() - 2 * HORA), eliminacion_solicitada_en: null,
});
const USUARIOS: Usuario[] = [
  u('administrador', 'Patricia Reyes', 'admin@espaciocomun.test', null, null, null),
  u('conserje', 'Juan Pérez', 'conserje@espaciocomun.test', null, null, null),
  u('comite', 'Gloria Fuentes', 'comite@espaciocomun.test', null, null, null),
  u('residente', 'María González', 'residente@espaciocomun.test', 'B', '1203', 'arrendatario', 'activo', '+56 9 1111 1111'),
  u('residente', 'Luis Muñoz', 'residente2@espaciocomun.test', 'A', '405', 'propietario'),
  u('residente', 'Ana Pérez', 'ana.perez@espaciocomun.test', 'A', '304', 'propietario', 'pendiente'),
  u('residente', 'Jorge Díaz', 'jorge.diaz@espaciocomun.test', 'B', '1105', 'arrendatario', 'pendiente'),
  u('residente', 'Camila Soto', 'camila.soto@espaciocomun.test', 'A', '702', 'arrendatario', 'pendiente'),
];

const DEPTOS: { id: string; torre: string; numero: string }[] = [];
for (const torre of ['A', 'B']) for (let piso = 1; piso <= 12; piso++) for (let n = 1; n <= 5; n++) {
  const numero = `${piso}${String(n).padStart(2, '0')}`;
  DEPTOS.push({ id: `${torre}-${numero}`, torre, numero });
}
const depId = (x: { torre: string | null; numero: string | null }): string => `${x.torre ?? ''}-${x.numero ?? ''}`;
const depTexto = (id: string): string => { const d = DEPTOS.find((x) => x.id === id); return d ? `Torre ${d.torre} · ${d.numero}` : id; };

const R = (hi: string, hf: string, dur: number, amin: number, amax: number, max: number, plazo: number): Regla => ({
  hora_inicio: hi, hora_fin: hf, duracion_bloque_min: dur, anticipacion_min_horas: amin, anticipacion_max_dias: amax,
  max_reservas_semana: max, plazo_cancelacion_horas: plazo,
});
/** Fotos de ejemplo del catálogo (public/fotos); se reemplazan por fotos reales desde Admin > Espacios. */
const FOTOS_BASE = `${location.origin}/fotos`;
const ESPACIOS: Espacio[] = [
  { id: 'e1', nombre: 'Quincho azotea', tipo: 'quincho', capacidad: 15, descripcion: 'Parrilla, mesa para 15 personas y vista a la cordillera.', foto_url: `${FOTOS_BASE}/quincho-azotea.svg`, activo: true, ...R('10:00', '22:00', 180, 24, 14, 2, 24) },
  { id: 'e2', nombre: 'Quincho jardín', tipo: 'quincho', capacidad: 12, descripcion: 'Parrilla y mesas en el jardín del primer piso.', foto_url: `${FOTOS_BASE}/quincho-jardin.svg`, activo: true, ...R('10:00', '22:00', 180, 24, 14, 2, 24) },
  { id: 'e3', nombre: 'Cancha multiuso', tipo: 'cancha', capacidad: 20, descripcion: 'Cancha de baby fútbol, básquetbol y vóleibol.', foto_url: `${FOTOS_BASE}/cancha-multiuso.svg`, activo: true, ...R('09:00', '22:00', 60, 24, 14, 3, 24) },
  { id: 'e4', nombre: 'Sala multiuso', tipo: 'sala', capacidad: 40, descripcion: 'Sala con mesas, sillas y cocina americana.', foto_url: `${FOTOS_BASE}/sala-multiuso.svg`, activo: true, ...R('10:00', '22:00', 180, 24, 14, 2, 24) },
  { id: 'e5', nombre: 'Piscina (temporada)', tipo: 'piscina', capacidad: 30, descripcion: 'Piscina de temporada; abre en diciembre.', foto_url: `${FOTOS_BASE}/piscina.svg`, activo: true, ...R('10:00', '20:00', 120, 24, 7, 3, 24) },
];

const RESERVAS: Reserva[] = [];
const BLOQUEOS: Bloqueo[] = [];
const ESPERAS: Espera[] = [];
const AUDITORIA: Auditoria[] = [];
interface Correo { id: number; para: string; asunto: string; texto: string; fecha_hora: string; }
const CORREOS: Correo[] = [];
let idCorreo = 1;
/** Contraseña y código de demostración (el prototipo no tiene servidor real). */
const CLAVE_DEMO = 'Espacio2026Demo';
const CODIGO_2FA = '123456';
const CLAVES: Record<string, string> = {};
const INTENTOS = new Map<string, { n: number; hasta: number }>();
const MAX_INTENTOS = 5;
const BLOQUEO_MIN = 15;
const SESION_MIN = 30;
let contador = 100;
let idAud = 1;

const minutos = (hhmm: string): number => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
const hhmm = (m: number): string => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

function bloquesDe(e: Espacio, fecha: string): { inicio: string; fin: string }[] {
  const out: { inicio: string; fin: string }[] = [];
  for (let m = minutos(e.hora_inicio); m + e.duracion_bloque_min <= minutos(e.hora_fin); m += e.duracion_bloque_min) {
    out.push({ inicio: isoChile(fecha, hhmm(m)), fin: isoChile(fecha, hhmm(m + e.duracion_bloque_min)) });
  }
  return out;
}

function auditar(usuario: string, accion: string, entidad: string, detalle: unknown): void {
  AUDITORIA.unshift({ id: idAud++, fecha_hora: iso(ahora()), usuario, accion, entidad, detalle });
}

/** Correo simulado: queda en la bandeja del destinatario (pantalla «Correos»). */
function enviarCorreo(para: string, asunto: string, texto: string): void {
  CORREOS.unshift({ id: idCorreo++, para, asunto, texto, fecha_hora: iso(ahora()) });
}
const correosDeDep = (dep: string): string[] =>
  USUARIOS.filter((v) => v.rol === 'residente' && v.estado === 'activo' && depId(v) === dep).map((v) => v.correo);
const fechaTexto = (f: string): string => new Date(f).toLocaleString('es-CL', { timeZone: ZONA, dateStyle: 'short', timeStyle: 'short' });

function crearReserva(espacio: Espacio, dia: string, indice: number, dep: string, estado: Reserva['estado'],
  creada: Reserva['creada_por'] = 'residente', dano = false): Reserva | null {
  const b = bloquesDe(espacio, dia)[indice];
  if (!b) return null;
  if (RESERVAS.some((r) => r.espacio_id === espacio.id && ['confirmada', 'usada'].includes(r.estado) && r.inicio === b.inicio)) return null;
  const solicitantes: Record<string, Sol> = {
    'B-1203': { nombre: 'María González', rut: '11111111-1', telefono: '+56 9 1111 1111' },
    'A-405': { nombre: 'Luis Muñoz', rut: '22222222-2', telefono: '+56 9 2222 2222' },
  };
  const r: Reserva = {
    id: `r${contador}`, codigo: `R-${String(contador++).padStart(5, '0')}`, espacio_id: espacio.id, dep, inicio: b.inicio, fin: b.fin,
    estado, creada_por: creada, sol: solicitantes[dep] ?? { nombre: 'Vecino de ejemplo', rut: '33333333-3', telefono: '+56 9 3333 3333' },
    entrega_en: null, devolucion_en: null, dano: false, dano_detalle: null, foto_clave: null, conserje: null,
    creada_en: iso(new Date(b.inicio).getTime() - 5 * DIA), recordatorio_enviado: false,
  };
  if (estado === 'usada') {
    r.entrega_en = iso(new Date(b.inicio).getTime() + 2 * 60_000);
    r.devolucion_en = iso(new Date(b.fin).getTime() - 5 * 60_000);
    r.conserje = 'Juan Pérez';
    if (dano) {
      const detalles: Record<string, string> = {
        e1: 'Reja de la parrilla quebrada.', e2: 'Mesa del jardín con una pata suelta.', e3: 'Red del arco sur rota.',
        e4: 'Dos sillas quebradas.', e5: 'Reposera dañada junto a la piscina.',
      };
      r.dano = true; r.dano_detalle = detalles[r.espacio_id] ?? 'Daño en el espacio.'; r.foto_clave = 'foto-demo';
    }
  }
  RESERVAS.push(r);
  return r;
}

function sembrar(): void {
  // Generador determinista, para que el prototipo muestre siempre lo mismo
  let semilla = 2026;
  const azar = (): number => { semilla = (semilla * 16807) % 2147483647; return semilla / 2147483647; };
  const elegir = <T>(a: T[]): T => a[Math.floor(azar() * a.length)];
  const otros = DEPTOS.filter((d) => d.id !== 'B-1203').map((d) => d.id);
  const hoyF = hoy();

  // Historial del departamento de María González (B-1203): reservas ya pasadas con distintos estados finales
  crearReserva(ESPACIOS[0], sumarDias(hoyF, -9), 1, 'B-1203', 'usada');
  crearReserva(ESPACIOS[2], sumarDias(hoyF, -16), 4, 'B-1203', 'usada');
  crearReserva(ESPACIOS[3], sumarDias(hoyF, -24), 2, 'B-1203', 'cancelada');
  crearReserva(ESPACIOS[0], sumarDias(hoyF, -33), 0, 'B-1203', 'inasistencia');
  crearReserva(ESPACIOS[2], sumarDias(hoyF, -45), 6, 'B-1203', 'usada');

  // Historial de 60 días (alimenta los reportes)
  for (let atras = 60; atras >= 1; atras--) {
    const dia = sumarDias(hoyF, -atras);
    for (const e of ESPACIOS.slice(0, 4)) {
      const n = bloquesDe(e, dia).length;
      for (let i = 0; i < n; i++) {
        if (azar() < 0.35) {
          const x = azar() * 100;
          const estado: Reserva['estado'] = x < 80 ? 'usada' : x < 93 ? 'cancelada' : 'inasistencia';
          crearReserva(e, dia, i, elegir(otros), estado, 'residente', estado === 'usada' && azar() < 0.04);
        }
      }
    }
  }
  const [quincho, , cancha, sala] = ESPACIOS;
  // Agenda de hoy y bloques de otros vecinos
  crearReserva(quincho, hoyF, 1, 'B-1203', 'confirmada');
  crearReserva(sala, hoyF, 3, 'A-405', 'confirmada');
  crearReserva(cancha, hoyF, 11, 'A-504', 'confirmada', 'conserje');
  for (const d of [2, 3, 5]) crearReserva(quincho, sumarDias(hoyF, d), 2, elegir(otros), 'confirmada');
  crearReserva(quincho, sumarDias(hoyF, 4), 3, 'B-1203', 'confirmada');
  crearReserva(cancha, sumarDias(hoyF, 2), 10, 'B-1203', 'confirmada');
  crearReserva(cancha, sumarDias(hoyF, 3), 5, 'A-101', 'confirmada');
  crearReserva(sala, sumarDias(hoyF, 1), 2, 'B-307', 'confirmada');
  crearReserva(ESPACIOS[4], sumarDias(hoyF, 2), 1, 'A-210', 'confirmada');

  BLOQUEOS.push(
    { id: 'b1', espacio_id: 'e3', inicio: isoChile(sumarDias(hoyF, 6), '09:00'), fin: isoChile(sumarDias(hoyF, 6), '13:00'), motivo: 'Mantención del piso de la cancha' },
    { id: 'b2', espacio_id: 'e4', inicio: isoChile(sumarDias(hoyF, 8), '10:00'), fin: isoChile(sumarDias(hoyF, 8), '22:00'), motivo: 'Asamblea de copropietarios' },
  );
  auditar('Patricia Reyes', 'crear', 'bloqueo', { motivo: 'Mantención del piso de la cancha' });
  auditar('Patricia Reyes', 'modificar', 'regla_espacio', { anterior: { max_reservas_semana: 2 }, nuevo: { max_reservas_semana: 3 }, espacio: 'Cancha multiuso' });
  auditar('Patricia Reyes', 'validar', 'usuario', { correo: 'luis.munoz@espaciocomun.test', resultado: 'aprobada' });
}
sembrar();

// ───────────────────────────── Utilidades de la API ─────────────────────────────
const CLAVE_SESION = 'espaciocomun.simulacion.usuario';
const CLAVE_ACTIVIDAD = 'espaciocomun.simulacion.actividad';
const usuarioActual = (): Usuario | null => {
  try {
    const id = sessionStorage.getItem(CLAVE_SESION);
    if (!id) return null;
    // La sesión se cierra tras 30 minutos sin actividad
    if (ahora() - Number(sessionStorage.getItem(CLAVE_ACTIVIDAD) ?? 0) > SESION_MIN * 60_000) { fijarSesion(null); return null; }
    sessionStorage.setItem(CLAVE_ACTIVIDAD, String(ahora()));
    return USUARIOS.find((x) => x.id === id && x.estado === 'activo') ?? null;
  } catch { return null; }
};
const fijarSesion = (id: string | null): void => {
  try {
    if (id) { sessionStorage.setItem(CLAVE_SESION, id); sessionStorage.setItem(CLAVE_ACTIVIDAD, String(ahora())); }
    else { sessionStorage.removeItem(CLAVE_SESION); sessionStorage.removeItem(CLAVE_ACTIVIDAD); }
  } catch { /* sin almacenamiento */ }
};
const publico = (x: Usuario): Omit<Usuario, 'estado'> => { const { estado: _e, ...resto } = x; return resto; };

class Falla { constructor(public status: number, public mensaje: string, public codigo: string, public extra: object = {}) {} }
const idDep = (x: Usuario): string => depId(x);
const espacioDe = (id: string): Espacio => { const e = ESPACIOS.find((x) => x.id === id); if (!e) throw new Falla(404, 'No existe ese espacio.', 'no_encontrado'); return e; };
const reservaDe = (id: string): Reserva => { const r = RESERVAS.find((x) => x.id === id); if (!r) throw new Falla(404, 'No existe esa reserva.', 'no_encontrado'); return r; };
const ocupa = (r: Reserva): boolean => r.estado === 'confirmada' || r.estado === 'usada';
const traslapa = (ai: string, af: string, bi: string, bf: string): boolean => new Date(ai) < new Date(bf) && new Date(bi) < new Date(af);
const puedeCancelar = (r: Reserva): boolean =>
  r.estado === 'confirmada' && new Date(r.inicio).getTime() - ahora() >= espacioDe(r.espacio_id).plazo_cancelacion_horas * HORA;

function exigir(...roles: Rol[]): Usuario {
  const yo = usuarioActual();
  if (!yo) throw new Falla(401, 'Tu sesión expiró. Ingresa de nuevo.', 'no_autenticado');
  if (roles.length && !roles.includes(yo.rol)) throw new Falla(403, 'No tienes permiso para esta acción.', 'prohibido');
  return yo;
}

function vistaReserva(r: Reserva): object {
  const e = espacioDe(r.espacio_id);
  return {
    id: r.id, codigo: r.codigo, espacio_id: r.espacio_id, espacio: e.nombre, departamento: depTexto(r.dep), inicio: r.inicio, fin: r.fin,
    estado: r.estado, creada_por: r.creada_por, puede_cancelar: puedeCancelar(r), plazo_cancelacion_horas: e.plazo_cancelacion_horas,
  };
}

function estadoDeBloque(e: Espacio, b: { inicio: string; fin: string }, yo: Usuario): Record<string, unknown> {
  const ini = new Date(b.inicio).getTime();
  const base = { inicio: b.inicio, fin: b.fin };
  if (new Date(b.fin).getTime() <= ahora()) return { ...base, estado: 'pasado' };
  const bloqueo = BLOQUEOS.find((x) => x.espacio_id === e.id && traslapa(x.inicio, x.fin, b.inicio, b.fin));
  if (bloqueo) return { ...base, estado: 'bloqueado', motivo: bloqueo.motivo };
  const r = RESERVAS.find((x) => x.espacio_id === e.id && ocupa(x) && x.inicio === b.inicio);
  if (r) {
    if (r.dep === idDep(yo) && yo.rol === 'residente') return { ...base, estado: 'propia', codigo: r.codigo, reserva_id: r.id };
    const espera = ESPERAS.find((x) => x.espacio_id === e.id && x.inicio === b.inicio && x.dep === idDep(yo) && ['en_espera', 'notificada'].includes(x.estado));
    return {
      ...base, estado: 'reservado', admite_espera: yo.rol === 'residente', lista_espera: espera?.estado ?? null,
      ...(yo.rol !== 'residente' ? { departamento: depTexto(r.dep), codigo: r.codigo, reserva_id: r.id } : {}),
    };
  }
  if (ini < ahora() + e.anticipacion_min_horas * HORA) return { ...base, estado: 'anticipacion_minima' };
  if (diaDe(b.inicio) > sumarDias(hoy(), e.anticipacion_max_dias)) return { ...base, estado: 'anticipacion_maxima' };
  return { ...base, estado: 'libre' };
}

function disponibilidad(id: string, desde: string, hasta: string): object {
  const yo = exigir();
  const e = espacioDe(id);
  const dias: { fecha: string; bloques: object[] }[] = [];
  for (let f = desde, i = 0; f <= hasta && i < 14; f = sumarDias(f, 1), i++) {
    dias.push({ fecha: f, bloques: bloquesDe(e, f).map((b) => estadoDeBloque(e, b, yo)) });
  }
  const semanas: object[] = [];
  for (let s = lunesDe(desde); s <= hasta; s = sumarDias(s, 7)) {
    const usadas = RESERVAS.filter((r) => r.espacio_id === e.id && r.dep === idDep(yo) && ocupa(r)
      && lunesDe(diaDe(r.inicio)) === s).length;
    semanas.push({ inicio: s, usadas, maximo: e.max_reservas_semana });
  }
  const { id: _i, nombre: _n, tipo: _t, capacidad: _c, descripcion: _d, foto_url: _f, activo: _a, ...regla } = e;
  return { espacio: vistaEspacio(e), regla, dias, semanas };
}

const vistaEspacio = (e: Espacio): object => ({ ...e });

function sugerencias(e: Espacio, desdeIso: string, yo: Usuario): object[] {
  const out: { inicio: string; fin: string }[] = [];
  for (let f = diaDe(desdeIso), i = 0; i < 7 && out.length < 3; f = sumarDias(f, 1), i++) {
    for (const b of bloquesDe(e, f)) {
      if (out.length < 3 && estadoDeBloque(e, b, yo)['estado'] === 'libre') out.push(b);
    }
  }
  return out;
}

function reservar(cuerpo: { espacio_id: string; inicio: string; solicitante: Sol; departamento_id?: string }): object {
  const yo = exigir('residente', 'conserje');
  const e = espacioDe(cuerpo.espacio_id);
  const b = bloquesDe(e, diaDe(cuerpo.inicio)).find((x) => new Date(x.inicio).getTime() === new Date(cuerpo.inicio).getTime());
  if (!b) throw new Falla(422, 'Ese horario no existe en este espacio.', 'bloque_invalido');
  const dep = yo.rol === 'conserje' ? (cuerpo.departamento_id ?? '') : idDep(yo);
  if (!dep) throw new Falla(422, 'Elige el departamento que pide la reserva.', 'departamento_requerido');
  const est = estadoDeBloque(e, b, yo)['estado'] as string;
  if (est === 'reservado' || est === 'propia') {
    throw new Falla(409, 'Ese bloque ya fue reservado por otro vecino. Elige uno de los horarios libres sugeridos.', 'bloque_ocupado',
      { sugerencias: sugerencias(e, b.inicio, yo) });
  }
  if (est === 'bloqueado') throw new Falla(409, 'El espacio está bloqueado en ese horario.', 'bloqueado');
  if (est === 'pasado') throw new Falla(422, 'No se puede reservar un horario que ya pasó.', 'pasado');
  if (est === 'anticipacion_minima') throw new Falla(422, `Debes reservar con al menos ${e.anticipacion_min_horas} horas de anticipación.`, 'anticipacion_minima');
  if (est === 'anticipacion_maxima') throw new Falla(422, `Solo se reserva con hasta ${e.anticipacion_max_dias} días de anticipación.`, 'anticipacion_maxima');
  const semana = lunesDe(diaDe(b.inicio));
  const usadas = RESERVAS.filter((r) => r.espacio_id === e.id && r.dep === dep && ocupa(r) && lunesDe(diaDe(r.inicio)) === semana).length;
  if (usadas >= e.max_reservas_semana) {
    throw new Falla(422, `Tu departamento ya usó las ${e.max_reservas_semana} reservas semanales permitidas para ${e.nombre}. Prueba con otra semana.`, 'limite_semanal');
  }
  const r: Reserva = {
    id: `r${contador}`, codigo: `R-${String(contador++).padStart(5, '0')}`, espacio_id: e.id, dep, inicio: b.inicio, fin: b.fin,
    estado: 'confirmada', creada_por: yo.rol === 'conserje' ? 'conserje' : 'residente', sol: cuerpo.solicitante,
    entrega_en: null, devolucion_en: null, dano: false, dano_detalle: null, foto_clave: null, conserje: null,
    creada_en: iso(ahora()), recordatorio_enviado: false,
  };
  RESERVAS.push(r);
  const dias = new Date(b.inicio).getTime() - ahora() >= DIA ? 'Te enviaremos un recordatorio 24 horas antes.' : 'Como falta menos de un día, no habrá recordatorio.';
  for (const cr of correosDeDep(dep)) enviarCorreo(cr, `Reserva confirmada ${r.codigo}`, `Tu reserva de ${e.nombre} quedó confirmada para el ${fechaTexto(b.inicio)}. ${dias} Puedes cancelarla hasta ${e.plazo_cancelacion_horas} horas antes.`);
  return vistaReserva(r);
}

/** Avisa por correo a la primera persona de la lista de espera: tiene 2 horas para confirmar. */
function avisarEspera(w: Espera): void {
  w.estado = 'notificada';
  w.plazo_hasta = iso(ahora() + 2 * HORA);
  const e = espacioDe(w.espacio_id);
  for (const cr of correosDeDep(w.dep)) {
    enviarCorreo(cr, `Se liberó un bloque en ${e.nombre}`, `El bloque del ${fechaTexto(w.inicio)} quedó libre. Tienes hasta las ${fechaTexto(w.plazo_hasta)} para confirmarlo desde «Mis reservas».`);
  }
}

/** Tareas programadas del servidor: inasistencias, recordatorios de 24 horas y plazos de la lista de espera. */
function tareasProgramadas(): void {
  const t = ahora();
  for (const r of RESERVAS) {
    if (r.estado !== 'confirmada') continue;
    const ini = new Date(r.inicio).getTime();
    if (new Date(r.fin).getTime() < t && !r.entrega_en) { r.estado = 'inasistencia'; continue; }
    // Recordatorio solo si faltan 24 horas o menos y la reserva se hizo con más de 24 horas de anticipación
    if (!r.recordatorio_enviado && ini > t && ini - t <= DIA && ini - new Date(r.creada_en).getTime() >= DIA) {
      r.recordatorio_enviado = true;
      const e = espacioDe(r.espacio_id);
      for (const cr of correosDeDep(r.dep)) {
        enviarCorreo(cr, `Recordatorio: ${e.nombre} el ${fechaTexto(r.inicio)}`, `Tu reserva ${r.codigo} comienza pronto. Si no la vas a usar, cancélala desde «Mis reservas» para liberar el bloque.`);
      }
    }
  }
  for (const w of ESPERAS) {
    if (w.estado === 'notificada' && w.plazo_hasta && new Date(w.plazo_hasta).getTime() < t) {
      w.estado = 'vencida';
      const sig = ESPERAS.filter((x) => x.espacio_id === w.espacio_id && x.inicio === w.inicio && x.estado === 'en_espera').sort((a, b) => a.orden - b.orden)[0];
      if (sig) avisarEspera(sig);
    }
  }
}

function cancelar(id: string): object {
  const yo = exigir('residente', 'administrador');
  const r = reservaDe(id);
  if (yo.rol === 'residente' && r.dep !== idDep(yo)) throw new Falla(403, 'Esa reserva no es de tu departamento.', 'prohibido');
  if (r.estado !== 'confirmada') throw new Falla(422, 'Esa reserva ya no se puede cancelar.', 'estado_invalido');
  const plazo = espacioDe(r.espacio_id).plazo_cancelacion_horas;
  if (!puedeCancelar(r)) {
    throw new Falla(422, `Solo puedes cancelar hasta ${plazo} horas antes del inicio. Contacta a conserjería.`, 'fuera_de_plazo');
  }
  r.estado = 'cancelada';
  const e = espacioDe(r.espacio_id);
  for (const cr of correosDeDep(r.dep)) enviarCorreo(cr, `Reserva cancelada ${r.codigo}`, `Se canceló tu reserva de ${e.nombre} del ${fechaTexto(r.inicio)}. El bloque quedó libre.`);
  const siguiente = ESPERAS.filter((x) => x.espacio_id === r.espacio_id && x.inicio === r.inicio && x.estado === 'en_espera')
    .sort((a, b) => a.orden - b.orden)[0];
  if (siguiente) avisarEspera(siguiente);
  return { mensaje: `Reserva ${r.codigo} cancelada. El bloque quedó libre${siguiente ? ' y se avisó a la lista de espera' : ''}.` };
}

const filaAgenda = (r: Reserva): object => ({
  id: r.id, codigo: r.codigo, espacio: espacioDe(r.espacio_id).nombre, departamento: depTexto(r.dep), inicio: r.inicio, fin: r.fin,
  solicitante_nombre: r.sol.nombre, solicitante_rut: r.sol.rut, solicitante_telefono: r.sol.telefono, estado: r.estado, creada_por: r.creada_por,
  situacion: r.devolucion_en ? 'devuelto' : r.entrega_en ? 'entregado' : r.estado === 'inasistencia' ? 'inasistencia' : 'pendiente',
});

function reportes(desde: string, hasta: string, espacioId: string | null): object {
  const dentro = (d: string, a: string, b: string): boolean => d >= a && d <= b;
  const dias = Math.round((new Date(`${hasta}T00:00:00Z`).getTime() - new Date(`${desde}T00:00:00Z`).getTime()) / DIA) + 1;
  const totales = (a: string, b: string): object => {
    const rs = RESERVAS.filter((r) => dentro(diaDe(r.inicio), a, b) && (!espacioId || r.espacio_id === espacioId));
    const usadas = rs.filter((r) => r.estado === 'usada').length;
    const inas = rs.filter((r) => r.estado === 'inasistencia').length;
    return { reservas: rs.length, cancelaciones: rs.filter((r) => r.estado === 'cancelada').length, inasistencias: inas, usadas,
      tasa_inasistencia: usadas + inas ? Math.round((inas / (usadas + inas)) * 1000) / 10 : 0 };
  };
  const rs = RESERVAS.filter((r) => dentro(diaDe(r.inicio), desde, hasta) && (!espacioId || r.espacio_id === espacioId) && r.estado !== 'cancelada');
  const porHora = new Map<string, number>();
  for (const r of rs) { const f = `${textoHora(r.inicio)} – ${textoHora(r.fin)}`; porHora.set(f, (porHora.get(f) ?? 0) + 1); }
  return {
    desde, hasta, totales: totales(desde, hasta),
    anterior: { ...totales(sumarDias(desde, -dias), sumarDias(desde, -1)), desde: sumarDias(desde, -dias), hasta: sumarDias(desde, -1) },
    demanda: [...porHora].map(([franja, reservas]) => ({ franja, reservas })).sort((a, b) => b.reservas - a.reservas).slice(0, 6),
    por_espacio: ESPACIOS.filter((e) => !espacioId || e.id === espacioId).map((e) => {
      const x = RESERVAS.filter((r) => r.espacio_id === e.id && dentro(diaDe(r.inicio), desde, hasta));
      return { id: e.id, espacio: e.nombre, reservas: x.filter((r) => r.estado !== 'cancelada').length,
        cancelaciones: x.filter((r) => r.estado === 'cancelada').length, inasistencias: x.filter((r) => r.estado === 'inasistencia').length };
    }),
  };
}

/** Foto de ejemplo para los daños registrados (public/fotos/dano-demo.svg). */
const FOTO = `${FOTOS_BASE}/dano-demo.svg`;

// ───────────────────────────── Enrutador ─────────────────────────────
type Cuerpo = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

function atender(req: HttpRequest<unknown>): unknown {
  const ruta = req.url.replace(/^\/api/, '').split('?')[0];
  const m = req.method;
  const q = (k: string): string | null => req.params.get(k);
  const c = (req.body ?? {}) as Cuerpo;
  let x: RegExpMatchArray | null;
  tareasProgramadas();

  // Autenticación
  if (m === 'POST' && ruta === '/auth/login') {
    const correo = String(c['correo'] ?? '').trim().toLowerCase();
    const usr = USUARIOS.find((v) => v.correo.toLowerCase() === correo);
    if (!usr) {
      auditar(correo || 'Sin nombre', 'fallo_login', 'sesion', { correo });
      throw new Falla(401, 'Correo o contraseña incorrectos.', 'credenciales');
    }
    const reg = INTENTOS.get(usr.id) ?? { n: 0, hasta: 0 };
    if (reg.hasta > ahora()) {
      throw new Falla(429, `Tu cuenta está bloqueada temporalmente. Vuelve a intentar en ${Math.ceil((reg.hasta - ahora()) / 60_000)} minutos.`, 'cuenta_bloqueada');
    }
    const fallar = (): never => {
      reg.n += 1;
      auditar(usr.nombre, 'fallo_login', 'sesion', { correo: usr.correo, intento: reg.n });
      if (reg.n >= MAX_INTENTOS) {
        reg.n = 0;
        reg.hasta = ahora() + BLOQUEO_MIN * 60_000;
        INTENTOS.set(usr.id, reg);
        auditar(usr.nombre, 'bloquear', 'sesion', { correo: usr.correo, minutos: BLOQUEO_MIN });
        enviarCorreo(usr.correo, 'Tu cuenta se bloqueó temporalmente', `Hubo ${MAX_INTENTOS} intentos fallidos seguidos de ingreso a tu cuenta. Por seguridad la bloqueamos por ${BLOQUEO_MIN} minutos. Si no fuiste tú, avisa a la administración.`);
        throw new Falla(429, `Fallaste ${MAX_INTENTOS} veces seguidas. Por seguridad bloqueamos tu cuenta por ${BLOQUEO_MIN} minutos y te avisamos por correo.`, 'cuenta_bloqueada');
      }
      INTENTOS.set(usr.id, reg);
      throw new Falla(401, `Correo o contraseña incorrectos. Te quedan ${MAX_INTENTOS - reg.n} intentos antes del bloqueo temporal.`, 'credenciales');
    };
    if (String(c['contrasena'] ?? '') !== (CLAVES[usr.id] ?? CLAVE_DEMO)) fallar();
    if (usr.estado === 'pendiente') throw new Falla(403, 'Tu cuenta está pendiente de validación por el administrador.', 'cuenta_pendiente');
    if (usr.estado === 'desactivado') throw new Falla(403, 'Tu cuenta está desactivada. Contacta a la administración.', 'cuenta_desactivada');
    // Doble factor obligatorio para administradores
    if (usr.rol === 'administrador') {
      const codigo = String(c['codigo'] ?? '').trim();
      if (!codigo) return { requiere_2fa: true };
      if (codigo !== CODIGO_2FA) fallar();
    }
    INTENTOS.delete(usr.id);
    auditar(usr.nombre, 'ingresar', 'sesion', { correo: usr.correo });
    fijarSesion(usr.id);
    return {};
  }
  if (m === 'POST' && ruta === '/auth/logout') { fijarSesion(null); return {}; }
  if (m === 'POST' && ruta === '/auth/reautenticar') return {};
  if (m === 'POST' && ruta === '/auth/recuperar') return { mensaje: 'Si el correo está registrado, te enviamos las instrucciones para crear una contraseña nueva.' };
  if (m === 'POST' && ruta === '/auth/restablecer') return {};
  if (m === 'GET' && ruta === '/auth/departamentos') return DEPTOS;
  if (m === 'POST' && ruta === '/auth/registro') {
    if (USUARIOS.some((v) => v.correo === c['correo'])) throw new Falla(409, 'Ese correo ya tiene una cuenta o una solicitud.', 'correo_existente');
    if (String(c['contrasena'] ?? '').length < 12) throw new Falla(422, 'La contraseña debe tener al menos 12 caracteres.', 'contrasena_debil');
    const d = DEPTOS.find((v) => v.id === c['departamento_id']);
    USUARIOS.push({ id: `u-${USUARIOS.length + 1}`, nombre: c['nombre'], correo: c['correo'], telefono: c['telefono'] ?? null, rol: 'residente',
      tipo_residente: c['tipo_residente'], estado: 'pendiente', torre: d?.torre ?? '', numero: d?.numero ?? '',
      consentimiento_en: iso(ahora()), eliminacion_solicitada_en: null });
    CLAVES[`u-${USUARIOS.length}`] = String(c['contrasena']);
    enviarCorreo(c['correo'], 'Recibimos tu solicitud de cuenta', 'Tu cuenta queda pendiente hasta que la administración confirme tu departamento con su listado. Te avisaremos por correo.');
    return {};
  }

  // Usuarios
  if (ruta === '/usuarios/yo') {
    const yo = exigir();
    if (m === 'GET') return publico(yo);
    if (m === 'PATCH') { yo.nombre = c['nombre']; yo.correo = c['correo']; yo.telefono = c['telefono'] ?? null; return {}; }
  }
  if (m === 'POST' && ruta === '/usuarios/yo/solicitar-eliminacion') {
    exigir().eliminacion_solicitada_en = iso(ahora());
    return { mensaje: 'Recibimos tu solicitud. La administración desactivará tu cuenta.' };
  }
  if (m === 'POST' && ruta === '/usuarios/yo/contrasena') {
    const yo = exigir();
    if (String(c['actual'] ?? '') !== (CLAVES[yo.id] ?? CLAVE_DEMO)) throw new Falla(422, 'La contraseña actual no es correcta.', 'contrasena_incorrecta');
    if (String(c['nueva'] ?? '').length < 12) throw new Falla(422, 'La contraseña nueva debe tener al menos 12 caracteres.', 'contrasena_debil');
    CLAVES[yo.id] = String(c['nueva']);
    return {};
  }
  if (m === 'GET' && ruta === '/correos/mios') {
    const yo = exigir();
    return CORREOS.filter((k) => k.para.toLowerCase() === yo.correo.toLowerCase()).slice(0, 100);
  }
  if (m === 'GET' && ruta === '/usuarios') {
    exigir('administrador');
    return USUARIOS.filter((v) => v.rol === 'residente' && v.estado === q('estado')).map(publico);
  }
  if ((x = ruta.match(/^\/usuarios\/([^/]+)\/(validar|desactivar)$/)) && m === 'PATCH') {
    const yo = exigir('administrador');
    const usr = USUARIOS.find((v) => v.id === x![1]);
    if (!usr) throw new Falla(404, 'No existe ese usuario.', 'no_encontrado');
    if (x[2] === 'validar') {
      usr.estado = c['aprobar'] ? 'activo' : 'desactivado';
      enviarCorreo(usr.correo, c['aprobar'] ? 'Tu cuenta fue validada' : 'Tu solicitud de cuenta fue rechazada',
        c['aprobar'] ? 'La administración confirmó tu departamento. Ya puedes ingresar y reservar los espacios comunes.' : 'La administración no pudo confirmar tu departamento con su listado. Contacta a la administración.');
      auditar(yo.nombre, 'validar', 'usuario', { correo: usr.correo, resultado: c['aprobar'] ? 'aprobada' : 'rechazada' });
      return { mensaje: c['aprobar'] ? `Cuenta de ${usr.nombre} validada.` : `Solicitud de ${usr.nombre} rechazada.` };
    }
    usr.estado = 'desactivado';
    RESERVAS.filter((r) => r.dep === depId(usr) && r.estado === 'confirmada' && new Date(r.inicio).getTime() > ahora()).forEach((r) => (r.estado = 'cancelada'));
    auditar(yo.nombre, 'desactivar', 'usuario', { correo: usr.correo });
    return { mensaje: `Cuenta de ${usr.nombre} desactivada. Sus reservas futuras se cancelaron.` };
  }

  // Espacios y reglas
  if (m === 'GET' && ruta === '/espacios') { exigir(); return ESPACIOS.filter((e) => e.activo || usuarioActual()?.rol === 'administrador').map(vistaEspacio); }
  if (m === 'POST' && ruta === '/espacios') {
    const yo = exigir('administrador');
    const e: Espacio = { id: `e${ESPACIOS.length + 1}`, ...c['espacio'], ...c['regla'] };
    ESPACIOS.push(e);
    auditar(yo.nombre, 'crear', 'espacio', { nombre: e.nombre });
    return vistaEspacio(e);
  }
  if ((x = ruta.match(/^\/espacios\/([^/]+)$/)) && m === 'PUT') {
    const yo = exigir('administrador');
    const e = espacioDe(x[1]); Object.assign(e, c);
    auditar(yo.nombre, 'modificar', 'espacio', { nombre: e.nombre });
    return {};
  }
  if ((x = ruta.match(/^\/espacios\/([^/]+)\/reglas$/)) && m === 'PUT') {
    const yo = exigir('administrador');
    const e = espacioDe(x[1]);
    const anterior = { max_reservas_semana: e.max_reservas_semana, anticipacion_min_horas: e.anticipacion_min_horas, plazo_cancelacion_horas: e.plazo_cancelacion_horas };
    Object.assign(e, c);
    auditar(yo.nombre, 'modificar', 'regla_espacio', { espacio: e.nombre, anterior, nuevo: c });
    return { mensaje: 'Reglas guardadas. Los cambios afectan solo a las reservas nuevas.' };
  }
  if ((x = ruta.match(/^\/espacios\/([^/]+)\/disponibilidad$/)) && m === 'GET') {
    const desde = q('desde') ?? hoy();
    return disponibilidad(x[1], desde, q('hasta') ?? desde);
  }

  // Bloqueos
  if (m === 'GET' && ruta === '/bloqueos') {
    exigir('administrador');
    return BLOQUEOS.filter((b) => new Date(b.fin).getTime() > ahora())
      .map((b) => ({ ...b, espacio: espacioDe(b.espacio_id).nombre })).sort((a, b) => a.inicio.localeCompare(b.inicio));
  }
  if (m === 'POST' && ruta === '/bloqueos') {
    const yo = exigir('administrador');
    if (new Date(c['fin']) <= new Date(c['inicio'])) throw new Falla(422, 'El término del bloqueo debe ser posterior al inicio.', 'rango_invalido');
    BLOQUEOS.push({ id: `b${BLOQUEOS.length + 1}${contador++}`, espacio_id: c['espacio_id'], inicio: c['inicio'], fin: c['fin'], motivo: c['motivo'] });
    const afectadas = RESERVAS.filter((r) => r.espacio_id === c['espacio_id'] && r.estado === 'confirmada' && traslapa(r.inicio, r.fin, c['inicio'], c['fin']));
    afectadas.forEach((r) => {
      r.estado = 'cancelada';
      for (const cr of correosDeDep(r.dep)) enviarCorreo(cr, `Reserva cancelada ${r.codigo}`, `Tu reserva de ${espacioDe(r.espacio_id).nombre} del ${fechaTexto(r.inicio)} se canceló porque el espacio quedó bloqueado: ${c['motivo']}.`);
    });
    auditar(yo.nombre, 'crear', 'bloqueo', { espacio: espacioDe(c['espacio_id']).nombre, motivo: c['motivo'] });
    return { reservas_canceladas: afectadas.map((r) => r.codigo) };
  }
  if ((x = ruta.match(/^\/bloqueos\/([^/]+)$/)) && m === 'DELETE') {
    const yo = exigir('administrador');
    const i = BLOQUEOS.findIndex((b) => b.id === x![1]);
    if (i >= 0) { auditar(yo.nombre, 'eliminar', 'bloqueo', { motivo: BLOQUEOS[i].motivo }); BLOQUEOS.splice(i, 1); }
    return {};
  }

  // Reservas
  if (m === 'POST' && ruta === '/reservas') return reservar(c as never);
  if (m === 'GET' && ruta === '/reservas/mias') {
    const yo = exigir('residente');
    return RESERVAS.filter((r) => r.dep === idDep(yo))
      .sort((a, b) => a.inicio.localeCompare(b.inicio)).map(vistaReserva);
  }
  if (m === 'POST' && ruta === '/reservas/enlace') {
    const yo = exigir('residente');
    const r = RESERVAS.find((v) => v.dep === idDep(yo) && v.estado === 'confirmada' && new Date(v.inicio).getTime() > ahora());
    if (!r) throw new Falla(404, 'El enlace ya no es válido.', 'enlace_invalido');
    return vistaReserva(r);
  }
  if ((x = ruta.match(/^\/reservas\/([^/]+)\/cancelar$/)) && m === 'PATCH') return cancelar(x[1]);
  if ((x = ruta.match(/^\/reservas\/([^/]+)\/entrega$/)) && m === 'POST') {
    const yo = exigir('conserje'); const r = reservaDe(x[1]);
    r.entrega_en = iso(ahora()); r.conserje = yo.nombre; return {};
  }
  if ((x = ruta.match(/^\/reservas\/([^/]+)\/devolucion$/)) && m === 'POST') {
    const yo = exigir('conserje'); const r = reservaDe(x[1]);
    r.devolucion_en = iso(ahora()); r.conserje = yo.nombre; r.estado = 'usada';
    r.dano = !!c['dano']; r.dano_detalle = c['dano_detalle'] ?? null; r.foto_clave = c['foto_clave'] ?? null;
    if (!r.entrega_en) r.entrega_en = r.devolucion_en;
    if (r.dano) auditar(yo.nombre, 'registrar', 'dano', { reserva: r.codigo, detalle: r.dano_detalle });
    return {};
  }
  if ((x = ruta.match(/^\/reservas\/([^/]+)\/registro$/)) && m === 'GET') {
    exigir('conserje', 'administrador'); const r = reservaDe(x[1]);
    return {
      reserva: { codigo: r.codigo, espacio: espacioDe(r.espacio_id).nombre, departamento: depTexto(r.dep), inicio: r.inicio, fin: r.fin },
      registro: r.entrega_en ? { entrega_en: r.entrega_en, devolucion_en: r.devolucion_en, dano: r.dano, dano_detalle: r.dano_detalle,
        foto_clave: r.foto_clave, conserje: r.conserje ?? 'Juan Pérez' } : null,
    };
  }
  if ((x = ruta.match(/^\/reservas\/([^/]+)\/fotos$/)) && m === 'POST') return { clave: 'foto-demo' };
  if (ruta.match(/^\/reservas\/([^/]+)\/fotos\/([^/]+)$/) && m === 'GET') return { url: FOTO };

  // Lista de espera
  if (m === 'GET' && ruta === '/lista-espera/mias') {
    const yo = exigir('residente');
    return ESPERAS.filter((e) => e.dep === idDep(yo) && ['en_espera', 'notificada'].includes(e.estado)).map((e) => ({
      id: e.id, espacio: espacioDe(e.espacio_id).nombre, inicio: e.inicio, fin: e.fin, estado: e.estado, plazo_hasta: e.plazo_hasta,
      posicion: ESPERAS.filter((o) => o.espacio_id === e.espacio_id && o.inicio === e.inicio && o.estado === 'en_espera' && o.orden <= e.orden).length || 1,
    }));
  }
  if (m === 'POST' && ruta === '/lista-espera') {
    const yo = exigir('residente');
    const e = espacioDe(c['espacio_id']);
    const b = bloquesDe(e, diaDe(c['inicio'])).find((v) => new Date(v.inicio).getTime() === new Date(c['inicio']).getTime());
    if (!b) throw new Falla(422, 'Ese horario no existe.', 'bloque_invalido');
    const previas = ESPERAS.filter((v) => v.espacio_id === e.id && v.inicio === b.inicio && v.estado === 'en_espera');
    ESPERAS.push({ id: `w${contador++}`, espacio_id: e.id, inicio: b.inicio, fin: b.fin, dep: idDep(yo), estado: 'en_espera', plazo_hasta: null, orden: contador });
    return { posicion: previas.length + 1 };
  }
  if ((x = ruta.match(/^\/lista-espera\/([^/]+)\/confirmar$/)) && m === 'POST') {
    const w = ESPERAS.find((v) => v.id === x![1]);
    if (!w || w.estado !== 'notificada') throw new Falla(422, 'Ese turno ya venció.', 'turno_vencido');
    const r = reservar({ espacio_id: w.espacio_id, inicio: w.inicio, solicitante: c['solicitante'] });
    w.estado = 'asignada';
    return r;
  }

  // Conserjería
  if (m === 'GET' && ruta === '/agenda') {
    exigir('conserje', 'administrador');
    return RESERVAS.filter((r) => diaDe(r.inicio) === (q('fecha') ?? hoy()) && r.estado !== 'cancelada')
      .sort((a, b) => a.inicio.localeCompare(b.inicio)).map(filaAgenda);
  }

  // Administración
  if (m === 'GET' && ruta === '/admin/reservas') {
    // Solo lectura: el administrador consulta quién reservó, pero no puede cancelar (solo bloquear con aviso).
    // Se muestra nombre y teléfono; el RUT no se entrega porque no hace falta para su función.
    const yo = exigir('administrador');
    const d = q('desde') ?? '0000-00-00'; const h = q('hasta') ?? '9999-99-99';
    const esp = q('espacio_id'); const est = q('estado');
    const filas = RESERVAS.filter((r) => diaDe(r.inicio) >= d && diaDe(r.inicio) <= h && (!esp || r.espacio_id === esp) && (!est || r.estado === est))
      .sort((a, b) => b.inicio.localeCompare(a.inicio)).slice(0, 200).map((r) => ({
        id: r.id, codigo: r.codigo, espacio: espacioDe(r.espacio_id).nombre, departamento: depTexto(r.dep), nombre: r.sol.nombre,
        telefono: r.sol.telefono, inicio: r.inicio, fin: r.fin, estado: r.estado, creada_por: r.creada_por,
      }));
    auditar(yo.nombre, 'consultar', 'reserva', { desde: q('desde'), hasta: q('hasta') });
    return filas;
  }
  if (m === 'GET' && ruta === '/danos') {
    exigir('administrador');
    const d = q('desde') ?? '0000-00-00'; const h = q('hasta') ?? '9999-99-99';
    return RESERVAS.filter((r) => r.dano && diaDe(r.inicio) >= d && diaDe(r.inicio) <= h).map((r) => ({
      reserva_id: r.id, codigo: r.codigo, espacio: espacioDe(r.espacio_id).nombre, departamento: depTexto(r.dep), inicio: r.inicio,
      nombre: r.sol.nombre, telefono: r.sol.telefono,
      devolucion_en: r.devolucion_en, dano_detalle: r.dano_detalle, foto_clave: r.foto_clave,
    }));
  }
  if (m === 'GET' && ruta === '/auditoria') {
    exigir('administrador', 'comite');
    const ent = q('entidad'); const lim = Number(q('limite') ?? 20);
    return AUDITORIA.filter((a) => !ent || a.entidad === ent).slice(0, lim);
  }
  if (m === 'GET' && ruta === '/reportes') {
    exigir('administrador', 'comite');
    return reportes(q('desde') ?? sumarDias(hoy(), -29), q('hasta') ?? hoy(), q('espacio_id'));
  }
  if (m === 'GET' && ruta === '/reportes/csv') {
    exigir('administrador', 'comite');
    const rep = reportes(q('desde') ?? sumarDias(hoy(), -29), q('hasta') ?? hoy(), q('espacio_id')) as { por_espacio: Record<string, unknown>[] };
    const filas = rep.por_espacio.map((e) => `${e['espacio']},${e['reservas']},${e['cancelaciones']},${e['inasistencias']}`);
    return new Blob([['espacio,reservas,cancelaciones,inasistencias', ...filas].join('\n')], { type: 'text/csv' });
  }

  throw new Falla(404, 'Esta función no está incluida en el prototipo.', 'no_encontrado');
}

export const interceptorSimulacion: HttpInterceptorFn = (req): Observable<never | HttpResponse<unknown>> => {
  if (!req.url.startsWith('/api')) return of(new HttpResponse({ status: 404 }));
  try {
    const cuerpo = atender(req);
    return of(new HttpResponse({ status: 200, body: cuerpo, url: req.url })).pipe(delay(120));
  } catch (e) {
    if (e instanceof Falla) {
      const error = { mensaje: e.mensaje, codigo: e.codigo, ...e.extra };
      return throwError(() => new HttpErrorResponse({ status: e.status, url: req.url, error: req.responseType === 'blob' ? new Blob([JSON.stringify(error)]) : error }));
    }
    console.error('Simulación:', e);
    return throwError(() => new HttpErrorResponse({ status: 500, url: req.url, error: { mensaje: 'Ocurrió un error inesperado.', codigo: 'desconocido' } }));
  }
};
