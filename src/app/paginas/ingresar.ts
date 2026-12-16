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
        <button type="submit" class="ancho" [disabled]="enviando()">Ingresar</button>
      </form>
      <p class="enlaces"><a routerLink="/solicitar-cuenta">Solicitar cuenta</a> · <a routerLink="/recuperar">Recuperar contraseña</a></p>
    </div>
    <p class="ayuda">La sesión se cierra tras 30 minutos sin actividad.</p>
  `,
  styles: `
    .tarjeta { max-width: 480px; }
    .ancho { width: 100%; }
    .enlaces { margin: 16px 0 0; }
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

  async ngOnInit(): Promise<void> {
    const u = this.sesion.cargada() ? this.sesion.usuario() : await this.sesion.cargar();
    if (u && !this.motivo()) await this.router.navigateByUrl(this.sesion.inicio(u.rol));
  }

  protected async ingresar(): Promise<void> {
    this.error.set('');
    this.enviando.set(true);
    try {
      await this.api.post('/auth/login', { correo: this.correo, contrasena: this.contrasena });
      this.contrasena = '';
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
