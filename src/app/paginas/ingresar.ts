import { Component, inject, input, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Api, errorApi, Sesion } from '../nucleo/servicios';

/** HU04 · Inicio de sesión con correo y contraseña. */
@Component({
  selector: 'app-ingresar',
  imports: [FormsModule, RouterLink],
  template: `
    <h1>Iniciar sesión</h1>
    @if (motivo() === 'expirada') {
      <p class="mensaje info" role="status">Tu sesión se cerró por seguridad. Vuelve a ingresar.</p>
    }
    @if (motivo() === 'contrasena') {
      <p class="mensaje exito" role="status">Tu contraseña se actualizó. Ingresa con la nueva contraseña.</p>
    }
    @if (error()) { <p class="mensaje error" role="alert">{{ error() }}</p> }

    <div class="tarjeta">
      <form (ngSubmit)="ingresar()">
        <div class="campo">
          <label for="correo">Correo</label>
          <input id="correo" name="correo" type="email" [(ngModel)]="correo" autocomplete="username"
                 placeholder="nombre@correo.cl" required>
        </div>
        <div class="campo">
          <label for="contrasena">Contraseña</label>
          <input id="contrasena" name="contrasena" type="password" [(ngModel)]="contrasena"
                 autocomplete="current-password" required>
        </div>
        @if (pide2fa()) {
          <div class="campo">
            <label for="codigo">Código de verificación (6 dígitos)</label>
            <input id="codigo" name="codigo" inputmode="numeric" maxlength="6" autocomplete="one-time-code" [(ngModel)]="codigo" required>
            <small class="ayuda">Los administradores ingresan con doble factor: el código de la aplicación autenticadora.</small>
          </div>
        }
        <button type="submit" class="ancho" [disabled]="enviando()">{{ pide2fa() ? 'Verificar e ingresar' : 'Ingresar' }}</button>
      </form>
      <p class="enlaces"><a routerLink="/solicitar-cuenta">Solicitar cuenta</a> · <a routerLink="/recuperar">Recuperar contraseña</a></p>
    </div>
    <p class="ayuda">La sesión se cierra tras 30 minutos sin actividad. Tras 5 intentos fallidos la cuenta se bloquea 15 minutos.</p>
    <div class="mensaje info demo">
      <strong>Cuentas de prueba del prototipo</strong>
      <p>Esto solo existe para probar. Todas usan la contraseña <code>Espacio2026Demo</code>.</p>
      <ul>
        <li><strong>Residente:</strong> <code>residente&#64;espaciocomun.test</code></li>
        <li><strong>Conserje:</strong> <code>conserje&#64;espaciocomun.test</code></li>
        <li><strong>Comité:</strong> <code>comite&#64;espaciocomun.test</code></li>
        <li><strong>Administrador:</strong> <code>admin&#64;espaciocomun.test</code>. Además te pedirá un código: escribe <code>123456</code>.</li>
      </ul>
    </div>
  `,
  styles: `
    .tarjeta { max-width: 480px; }
    .ancho { width: 100%; }
    .enlaces { margin: 16px 0 0; }
    .demo { max-width: 480px; margin-top: 12px; }
    .demo p { margin: 4px 0; }
    .demo ul { margin: 4px 0 0; padding-left: 20px; }
  `,
})
export class Ingresar implements OnInit {
  private api = inject(Api);
  private sesion = inject(Sesion);
  private router = inject(Router);
  readonly motivo = input<string>();
  readonly volver = input<string>();
  protected error = signal('');
  protected enviando = signal(false);
  protected correo = '';
  protected contrasena = '';
  protected codigo = '';
  protected pide2fa = signal(false);

  async ngOnInit(): Promise<void> {
    const u = this.sesion.cargada() ? this.sesion.usuario() : await this.sesion.cargar();
    if (u && !this.motivo()) await this.router.navigateByUrl(this.sesion.inicio(u.rol));
  }

  protected async ingresar(): Promise<void> {
    this.error.set('');
    this.enviando.set(true);
    try {
      const r = await this.api.post<{ requiere_2fa?: boolean }>('/auth/login',
        { correo: this.correo, contrasena: this.contrasena, codigo: this.pide2fa() ? this.codigo : undefined });
      if (r?.requiere_2fa) { this.pide2fa.set(true); return; }
      this.contrasena = '';
      this.codigo = '';
      this.pide2fa.set(false);
      await this.entrar();
    } catch (e) {
      this.error.set(errorApi(e).mensaje);
    } finally {
      this.enviando.set(false);
    }
  }

  private async entrar(): Promise<void> {
    const u = await this.sesion.cargar();
    if (!u) throw new Error('sin sesión');
    const volver = this.volver();
    await this.router.navigateByUrl(volver && volver.startsWith('/') && !volver.startsWith('//') ? volver
      : this.sesion.inicio(u.rol));
  }
}
