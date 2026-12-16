import { Directive, ElementRef, forwardRef, inject, input } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { formatoRut } from '../nucleo/rut';
import { DIGITOS_TELEFONO, digitosTelefono, formatoTelefono } from '../nucleo/telefono';

interface Formato {
  /** Deja solo los caracteres permitidos. */
  limpiar(texto: string): string;
  /** Indica si se acepta lo escrito; si no, el campo conserva lo que tenía. */
  admite(nuevo: string, previo: string): boolean;
  /** Texto que se ve en el campo. */
  mostrar(limpio: string): string;
  /** Valor que se envía. */
  valor(limpio: string): string;
}

const FORMATOS: Record<'rut' | 'telefono', Formato> = {
  // 7 u 8 números y el dígito verificador, que es un número o K y siempre va al final
  rut: {
    limpiar: (t) => t.toUpperCase().replace(/[^\dK]/g, '').replace(/^[0K]+/, ''),
    admite: (n, previo) => /^\d{0,8}[\dK]?$/.test(n) && (!n.endsWith('K') || n.length >= 8 || previo.endsWith('K')),
    mostrar: formatoRut,
    valor: formatoRut,
  },
  telefono: {
    limpiar: digitosTelefono,
    admite: (n, previo) => n.length <= DIGITOS_TELEFONO || n.length < previo.length,
    mostrar: formatoTelefono,
    valor: (n) => (n ? `+56 ${formatoTelefono(n)}` : ''),
  },
};

const SIGNIFICATIVO = /[\dK]/i;

/** Campo de RUT o teléfono: no deja escribir otros caracteres ni más números de los que corresponden,
 *  y agrega los puntos, el guion y los espacios. Es una ayuda al escribir: el servidor valida de nuevo. */
@Directive({
  selector: 'input[appFormato]',
  host: { '(input)': 'alEscribir($event)', '(blur)': 'alSalir()', spellcheck: 'false' },
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => EntradaFormato), multi: true }],
})
export class EntradaFormato implements ControlValueAccessor {
  readonly appFormato = input.required<'rut' | 'telefono'>();
  private campo = inject<ElementRef<HTMLInputElement>>(ElementRef).nativeElement;
  private limpio = '';
  private avisar: (valor: string) => void = () => undefined;
  protected alSalir: () => void = () => undefined;

  writeValue(valor: string | null): void {
    const f = FORMATOS[this.appFormato()];
    this.limpio = f.limpiar(valor ?? '');
    this.campo.value = f.mostrar(this.limpio);
  }

  registerOnChange(fn: (valor: string) => void): void { this.avisar = fn; }
  registerOnTouched(fn: () => void): void { this.alSalir = fn; }

  protected alEscribir(evento: Event): void {
    const f = FORMATOS[this.appFormato()];
    const { value, selectionStart } = this.campo;
    // El cursor se ubica por los caracteres que quedan a su derecha: los puntos y espacios se recalculan
    let derecha = [...value.slice(selectionStart ?? value.length)].filter((c) => SIGNIFICATIVO.test(c)).length;
    const nuevo = f.limpiar(value);
    if (f.admite(nuevo, this.limpio)) this.limpio = nuevo;
    const texto = f.mostrar(this.limpio);
    this.campo.value = texto;
    let cursor = texto.length;
    while (cursor > 0 && derecha > 0) if (SIGNIFICATIVO.test(texto[--cursor])) derecha--;
    const haciaAdelante = (evento as InputEvent).inputType === 'deleteContentForward';
    while (!haciaAdelante && cursor > 0 && !SIGNIFICATIVO.test(texto[cursor - 1])) cursor--;
    this.campo.setSelectionRange(cursor, cursor);
    this.avisar(f.valor(this.limpio));
  }
}
