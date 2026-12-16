/** RUT chileno: formato 12.345.678-5 y dígito verificador (módulo 11). El servidor lo valida de nuevo. */
const limpiar = (rut: string): string => rut.replace(/[.\-\s]/g, '').toUpperCase();

export function rutValido(rut: string): boolean {
  const limpio = limpiar(rut);
  if (!/^[1-9]\d{6,7}[\dK]$/.test(limpio)) return false;
  const suma = [...limpio.slice(0, -1)].reverse().reduce((s, d, i) => s + Number(d) * (2 + (i % 6)), 0);
  const resto = 11 - (suma % 11);
  return limpio.at(-1) === (resto === 11 ? '0' : resto === 10 ? 'K' : String(resto));
}

/** Agrega los puntos y el guion (12.345.678-5). Mientras se escribe, el guion aparece desde el octavo carácter,
 *  que es cuando el RUT puede estar completo. */
export function formatoRut(rut: string): string {
  const limpio = limpiar(rut);
  const completo = limpio.length >= 8;
  const numero = (completo ? limpio.slice(0, -1) : limpio).replace(/\B(?=(\d{3})+$)/g, '.');
  return completo ? `${numero}-${limpio.at(-1)}` : numero;
}
