import { Component, inject, OnInit, signal } from '@angular/core';
import { textoFechaHora } from '../nucleo/fechas';
import { Api, errorApi } from '../nucleo/servicios';

interface Correo { id: number; asunto: string; texto: string; fecha_hora: string; }

/** RF08 · Correos que el sistema envía (confirmación, recordatorio, cancelación, validación, bloqueo de cuenta).
 *  En el prototipo no hay servidor de correo: aquí se ven los mensajes que recibiría la persona con sesión iniciada. */
@Component({
  selector: 'app-correos',
  template: `
    <h1>Correos</h1>
    <p class="ayuda">Prototipo: en la versión real estos mensajes llegan al correo de la persona. Aquí ves los que el
      sistema enviaría a tu cuenta.</p>
    @if (error()) { <p class="mensaje error" role="alert">{{ error() }}</p> }
    @for (c of correos(); track c.id) {
      <article class="tarjeta">
        <h2>{{ c.asunto }}</h2>
        <p class="ayuda">{{ fecha(c.fecha_hora) }}</p>
        <p>{{ c.texto }}</p>
      </article>
    } @empty {
      <p class="ayuda">Aún no hay correos para tu cuenta.</p>
    }
  `,
  styles: `h2 { font-size: 18px; margin: 0 0 4px; }`,
})
export class Correos implements OnInit {
  private api = inject(Api);
  protected correos = signal<Correo[]>([]);
  protected error = signal('');
  protected fecha = textoFechaHora;

  async ngOnInit(): Promise<void> {
    try {
      this.correos.set(await this.api.get<Correo[]>('/correos/mios'));
    } catch (e) {
      this.error.set(errorApi(e).mensaje);
    }
  }
}
