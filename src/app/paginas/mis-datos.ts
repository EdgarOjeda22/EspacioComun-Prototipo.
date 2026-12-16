import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { EntradaFormato } from '../componentes/entrada-formato';
import { textoFechaHora } from '../nucleo/fechas';
import { Usuario } from '../nucleo/modelos';
import { Api, Dialogos, errorApi, Sesion } from '../nucleo/servicios';
import { ERROR_TELEFONO, telefonoValido } from '../nucleo/telefono';

/** HU04 criterio 5 · Derechos sobre los datos: ver y corregir los datos y pedir su eliminación. */
@Component({
  selector: 'app-mis-datos',
  imports: [EntradaFormato, FormsModule],
  template: `
    <h1>Mis datos</h1>
    @if (mensaje()) { <p class="mensaje exito" role="status">{{ mensaje() }}</p> }
    @if (error()) { <p class="mensaje error" role="alert">{{ error() }}</p> }
    @if (yo(); as u) {
      <form class="tarjeta" (ngSubmit)="guardar()">
        <h2>Datos personales</h2>
        <div class="rejilla">
          <div class="campo">
            <label for="nombre">Nombre</label>
            <input id="nombre" name="nombre" [(ngModel)]="datos.nombre" maxlength="100" required>
          </div>
          <div class="campo">
            <label for="correo">Correo</label>
            <input id="correo" name="correo" type="email" [(ngModel)]="datos.correo" maxlength="120" required>
          </div>
          <div class="campo">
            <label for="telefono">Teléfono</label>
            <div class="con-prefijo"><span aria-hidden="true">+56</span>
              <input id="telefono" name="telefono" type="tel" appFormato="telefono" [(ngModel)]="datos.telefono"
                     autocomplete="tel" placeholder="9 1234 5678" aria-describedby="ayuda-telefono">
            </div>
            <small id="ayuda-telefono" class="ayuda">9 dígitos, sin el +56.</small>
          </div>
        </div>
        @if (u.numero) {
          <p>Departamento: <strong>{{ u.torre ? 'Torre ' + u.torre + ' · ' : '' }}{{ u.numero }}</strong>{{ u.tipo_residente ? ' (' + u.tipo_residente + ')' : '' }}.
            Para cambiarlo, contacta a la administración.</p>
        }
        <button type="submit">Guardar cambios</button>
      </form>

      <section class="tarjeta">
        <h2>Consentimiento y finalidad</h2>
        <p>Aceptaste el tratamiento de tus datos el {{ fechaHora(u.consentimiento_en) }}.</p>
        <p class="ayuda">Tus datos (nombre, departamento, correo y teléfono) se usan solo para gestionar las reservas de los
          espacios comunes, según la Ley 19.628 y la Ley 21.719. Al reservar también se
          pide el RUT de quien reserva, que ve conserjería para entregar el espacio. Los demás residentes nunca ven tu nombre ni tu departamento.</p>
        @if (u.rol === 'residente') {
          @if (u.eliminacion_solicitada_en) {
            <p class="mensaje info">Pediste eliminar tus datos el {{ fechaHora(u.eliminacion_solicitada_en) }}. La administración la atenderá.</p>
          } @else {
            <button type="button" class="secundario" (click)="pedirEliminacion()">Pedir la eliminación de mis datos</button>
          }
        }
      </section>

      <form class="tarjeta" (ngSubmit)="cambiarContrasena()">
        <h2>Cambiar contraseña</h2>
        <div class="rejilla">
          <div class="campo">
            <label for="actual">Contraseña actual</label>
            <input id="actual" name="actual" type="password" [(ngModel)]="claves.actual" autocomplete="current-password" required>
          </div>
          <div class="campo">
            <label for="nueva">Nueva contraseña (mínimo 12 caracteres)</label>
            <input id="nueva" name="nueva" type="password" [(ngModel)]="claves.nueva" autocomplete="new-password" minlength="12" maxlength="64" required>
          </div>
        </div>
        <p class="ayuda">Al cambiarla se cierran todas tus sesiones.</p>
        <button type="submit">Cambiar contraseña</button>
      </form>
    }
  `,
})
export class MisDatos implements OnInit {
  private api = inject(Api);
  private sesion = inject(Sesion);
  private dialogos = inject(Dialogos);
  protected yo = signal<Usuario | null>(null);
  protected mensaje = signal('');
  protected error = signal('');
  protected datos = { nombre: '', correo: '', telefono: '' };
  protected claves = { actual: '', nueva: '' };
  protected fechaHora = textoFechaHora;

  ngOnInit(): Promise<void> {
    return this.cargar();
  }

  private async cargar(): Promise<void> {
    const u = await this.api.get<Usuario>('/usuarios/yo');
    this.yo.set(u);
    this.datos = { nombre: u.nombre, correo: u.correo, telefono: u.telefono ?? '' };
  }

  private async hacer(accion: () => Promise<string>): Promise<void> {
    this.mensaje.set('');
    this.error.set('');
    try { this.mensaje.set(await accion()); } catch (e) { this.error.set(errorApi(e).mensaje); }
  }

  protected async guardar(): Promise<void> {
    if (this.datos.telefono && !telefonoValido(this.datos.telefono)) {
      this.mensaje.set('');
      this.error.set(ERROR_TELEFONO);
      return;
    }
    await this.hacer(async () => {
      await this.api.patch('/usuarios/yo', { ...this.datos, telefono: this.datos.telefono || null });
      await this.cargar();
      await this.sesion.cargar();
      return 'Tus datos se actualizaron.';
    });
  }

  protected async pedirEliminacion(): Promise<void> {
    const ok = await this.dialogos.confirmar('Eliminar mis datos', 'La administración desactivará tu cuenta: tus reservas ' +
      'futuras se cancelarán y tu historial quedará anonimizado. ¿Enviar la solicitud?', 'Enviar solicitud');
    if (ok) await this.hacer(async () => {
      const r = await this.api.post<{ mensaje: string }>('/usuarios/yo/solicitar-eliminacion');
      await this.cargar();
      return r.mensaje;
    });
  }

  protected async cambiarContrasena(): Promise<void> {
    await this.hacer(async () => {
      await this.api.post('/usuarios/yo/contrasena', this.claves);
      this.sesion.usuario.set(null);
      await this.sesion.salir('contrasena');
      return '';
    });
  }
}
