import { Component, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Solicitante, Usuario } from '../nucleo/modelos';
import { rutValido } from '../nucleo/rut';
import { ERROR_TELEFONO, telefonoValido } from '../nucleo/telefono';
import { EntradaFormato } from './entrada-formato';

/** Parte del nombre y el teléfono de la cuenta; en conserjería se escriben los de quien pide la reserva. */
export function solicitanteInicial(u: Usuario | null): Solicitante {
  const propio = u?.rol === 'residente';
  return { nombre: propio ? u.nombre : '', rut: '', telefono: propio ? (u.telefono ?? '') : '' };
}

/** Primer dato que falta o no es válido, o '' si están completos. */
export function errorSolicitante(s: Solicitante): string {
  if (s.nombre.trim().length < 2) return 'Escribe el nombre de quien reserva.';
  if (!s.rut.trim()) return 'Escribe el RUT de quien reserva.';
  if (!rutValido(s.rut)) return 'El RUT no es válido. Revisa el número y el dígito verificador.';
  return telefonoValido(s.telefono) ? '' : ERROR_TELEFONO;
}

/** HU02 · Datos que se piden al reservar: nombre, RUT y teléfono. El departamento va como contenido,
 *  porque el residente usa el de su cuenta y conserjería lo elige. */
@Component({
  selector: 'app-datos-solicitante',
  imports: [EntradaFormato, FormsModule],
  template: `
    <div class="rejilla">
      <div class="campo">
        <label for="sol-nombre">Nombre completo</label>
        <input id="sol-nombre" name="sol-nombre" [(ngModel)]="datos().nombre" maxlength="100" required
               [attr.autocomplete]="propio() ? 'name' : 'off'">
      </div>
      <div class="campo">
        <label for="sol-rut">RUT</label>
        <input id="sol-rut" name="sol-rut" appFormato="rut" [(ngModel)]="datos().rut" required autocapitalize="characters"
               placeholder="12.345.678-5" aria-describedby="ayuda-rut" [attr.autocomplete]="propio() ? 'on' : 'off'">
        <small id="ayuda-rut" class="ayuda">Solo números y K, con el dígito verificador.</small>
      </div>
      <div class="campo">
        <label for="sol-telefono">Teléfono</label>
        <div class="con-prefijo"><span aria-hidden="true">+56</span>
          <input id="sol-telefono" name="sol-telefono" type="tel" appFormato="telefono" [(ngModel)]="datos().telefono" required
                 placeholder="9 1234 5678" aria-describedby="ayuda-telefono" [attr.autocomplete]="propio() ? 'tel' : 'off'">
        </div>
        <small id="ayuda-telefono" class="ayuda">9 dígitos, sin el +56.</small>
      </div>
      <ng-content />
    </div>
    <p class="ayuda">Conserjería usa estos datos para entregar el espacio. Los demás residentes no los ven.</p>
  `,
})
export class DatosSolicitante {
  readonly datos = input.required<Solicitante>();
  readonly propio = input(true);
}
