/** Teléfono chileno: 9 dígitos. Se guarda como +56 9 1234 5678 y el servidor lo valida de nuevo. */
export const DIGITOS_TELEFONO = 9;

/** Solo los dígitos, sin el código de país (+56) ni el 0 inicial. */
export function digitosTelefono(telefono: string): string {
  const digitos = telefono.replace(/\D/g, '').replace(/^0+/, '');
  return digitos.length > DIGITOS_TELEFONO && digitos.startsWith('56') ? digitos.slice(2) : digitos;
}

// 56 no es código de área: 9 dígitos que empiezan así son un número con el +56 incompleto
export const telefonoValido = (telefono: string): boolean => /^(?!56)[2-9]\d{8}$/.test(digitosTelefono(telefono));

/** 9 1234 5678, también mientras se escribe. */
export const formatoTelefono = (digitos: string): string =>
  [digitos.slice(0, 1), digitos.slice(1, 5), digitos.slice(5)].filter(Boolean).join(' ');

export const ERROR_TELEFONO = 'El teléfono debe tener 9 dígitos, por ejemplo 9 1234 5678.';
