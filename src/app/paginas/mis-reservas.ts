import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatosSolicitante, errorSolicitante, solicitanteInicial } from '../componentes/datos-solicitante';
import { textoFechaCorta, textoFechaHora, textoHorario } from '../nucleo/fechas';
import { EntradaListaEspera, Reserva, Solicitante } from '../nucleo/modelos';
import { Api, Dialogos, errorApi, Sesion } from '../nucleo/servicios';

export const ESTADOS: Record<string, string> = {
  confirmada: 'Confirmada', cancelada: 'Cancelada', usada: 'Usada', inasistencia: 'Inasistencia',
  en_espera: 'En espera', notificada: 'Se liberó', asignada: 'Asignada', vencida: 'Vencida',
};

/** HU05 · Cancelar una reserva dentro del plazo y HU09 · lista de espera. Historial del departamento. */
@Component({
  selector: 'app-mis-reservas',
  imports: [DatosSolicitante, FormsModule],
  template: `
    <h1>Mis reservas</h1>
    @if (mensaje()) { <p class="mensaje exito" role="status">{{ mensaje() }}</p> }
    @if (error()) { <p class="mensaje error" role="alert">{{ error() }}</p> }
    <h2>Próximas</h2>
    @for (r of proximas(); track r.id) {
      <article class="tarjeta">
        <div class="cabecera">
          <h3>{{ r.espacio }}</h3>
          <span class="estado" [class]="'estado ' + r.estado">{{ estados[r.estado] }}</span>
        </div>
        <p class="ayuda">{{ fechaCorta(r.inicio) }} · {{ horario(r.inicio, r.fin) }} · Código {{ r.codigo }}
          @if (r.creada_por === 'conserje') { · creada por conserjería }</p>
        @if (r.puede_cancelar) {
          <button type="button" class="secundario ancho" (click)="cancelar(r)">Cancelar reserva</button>
        } @else if (r.estado === 'confirmada') {
          <p class="ayuda">Fuera de plazo: se cancela hasta {{ r.plazo_cancelacion_horas }} h antes.
            Contacta a la administración, que puede liberar el bloque.</p>
        }
      </article>
    } @empty {
      <p class="ayuda">No tienes reservas próximas.</p>
    }
    <p class="ayuda">Puedes cancelar hasta el plazo de cada espacio (por defecto, 24 horas antes del inicio).</p>

    <h2>Historial</h2>
    @for (r of historial(); track r.id) {
      <article class="tarjeta">
        <div class="cabecera">
          <h3>{{ r.espacio }}</h3>
          <span class="estado" [class]="'estado ' + r.estado">{{ estados[r.estado] }}</span>
        </div>
        <p class="ayuda">{{ fechaCorta(r.inicio) }} · {{ horario(r.inicio, r.fin) }} · Código {{ r.codigo }}
          @if (r.creada_por === 'conserje') { · creada por conserjería }</p>
      </article>
    } @empty {
      <p class="ayuda">Aún no tienes reservas anteriores.</p>
    }

    <h2>Lista de espera</h2>
    @for (e of espera(); track e.id) {
      <article class="tarjeta">
        <div class="cabecera">
          <h3>{{ e.espacio }}</h3>
          <span class="estado" [class]="'estado ' + e.estado">{{ estados[e.estado] }}</span>
        </div>
        <p class="ayuda">{{ fechaCorta(e.inicio) }} · {{ horario(e.inicio, e.fin) }}
          @if (e.estado === 'en_espera') { · lugar {{ e.posicion }} en la lista }</p>
        @if (e.estado === 'notificada' && e.plazo_hasta) {
          <p>El bloque se liberó. Tienes hasta el {{ fechaHora(e.plazo_hasta) }} para confirmarlo.</p>
          @if (confirmando() === e.id) {
            <form (ngSubmit)="confirmar(e)">
              <app-datos-solicitante [datos]="solicitante">
                <div class="campo">
                  <label for="departamento">Departamento</label>
                  <input id="departamento" [value]="departamento()" readonly>
                  <small class="ayuda">Es el de tu cuenta.</small>
                </div>
              </app-datos-solicitante>
              @if (errorDatos()) { <p class="mensaje error" role="alert">{{ errorDatos() }}</p> }
              <div class="acciones">
                <button type="submit" [disabled]="enviando()">Confirmar reserva</button>
                <button type="button" class="secundario" (click)="confirmando.set('')">Volver</button>
              </div>
            </form>
          } @else {
            <button type="button" (click)="pedirDatos(e)">Confirmar el bloque</button>
          }
        }
      </article>
    } @empty {
      <p class="ayuda">No estás en ninguna lista de espera. Puedes anotarte tocando un bloque «Reservado» del calendario.</p>
    }
  `,
  styles: `
    .cabecera { display: flex; justify-content: space-between; align-items: flex-start; gap: 8px; }
    h2, h3 { margin: 0 0 4px; } .ancho { width: 100%; }
  `,
})
export class MisReservas implements OnInit {
  private api = inject(Api);
  private dialogos = inject(Dialogos);
  private sesion = inject(Sesion);
  protected reservas = signal<Reserva[]>([]);
  /** Reservas que todavía no terminan (de la más cercana a la más lejana). */
  protected proximas = computed(() => this.reservas().filter((r) => this.esProxima(r))
    .sort((a, b) => a.inicio.localeCompare(b.inicio)));
  /** Todo lo demás, del más reciente al más antiguo: usadas, canceladas e inasistencias. */
  protected historial = computed(() => this.reservas().filter((r) => !this.esProxima(r))
    .sort((a, b) => b.inicio.localeCompare(a.inicio)));
  private esProxima(r: Reserva): boolean {
    return r.estado === 'confirmada' && new Date(r.fin).getTime() > Date.now();
  }
  protected espera = signal<EntradaListaEspera[]>([]);
  protected mensaje = signal('');
  protected error = signal('');
  protected confirmando = signal('');  // solicitud de la lista de espera que está pidiendo los datos
  protected errorDatos = signal('');
  protected enviando = signal(false);
  protected solicitante: Solicitante = solicitanteInicial(null);
  protected departamento = computed(() => {
    const u = this.sesion.usuario();
    return u?.torre ? `Torre ${u.torre} · ${u.numero}` : (u?.numero ?? '');
  });
  protected estados = ESTADOS;
  protected fechaCorta = textoFechaCorta;
  protected fechaHora = textoFechaHora;
  protected horario = textoHorario;

  ngOnInit(): Promise<void> {
    return this.cargar();
  }

  private async cargar(): Promise<void> {
    try {
      const [r, e] = await Promise.all([this.api.get<Reserva[]>('/reservas/mias'),
        this.api.get<EntradaListaEspera[]>('/lista-espera/mias')]);
      this.reservas.set(r);
      this.espera.set(e);
    } catch (e) {
      this.error.set(errorApi(e).mensaje);
    }
  }

  protected async cancelar(r: Reserva): Promise<void> {
    const ok = await this.dialogos.confirmar('Cancelar reserva',
      `¿Cancelar la reserva ${r.codigo} de ${r.espacio} (${textoFechaCorta(r.inicio)}, ${textoHorario(r.inicio, r.fin)})? ` +
      'El bloque quedará libre para otros vecinos.', 'Sí, cancelar');
    if (!ok) return;
    try {
      this.mensaje.set((await this.api.patch<{ mensaje: string }>(`/reservas/${r.id}/cancelar`)).mensaje);
      this.error.set('');
      await this.cargar();
    } catch (e) {
      this.error.set(errorApi(e).mensaje);
    }
  }

  protected pedirDatos(e: EntradaListaEspera): void {
    this.solicitante = solicitanteInicial(this.sesion.usuario());
    this.errorDatos.set('');
    this.confirmando.set(e.id);
  }

  protected async confirmar(e: EntradaListaEspera): Promise<void> {
    this.errorDatos.set(errorSolicitante(this.solicitante));
    if (this.errorDatos() || this.enviando()) return;
    this.enviando.set(true);
    try {
      const r = await this.api.post<Reserva>(`/lista-espera/${e.id}/confirmar`, { solicitante: this.solicitante });
      this.mensaje.set(`Reserva confirmada: ${r.codigo}. Te enviamos un correo de confirmación.`);
      this.error.set('');
    } catch (err) {
      this.error.set(errorApi(err).mensaje);
    } finally {
      this.enviando.set(false);
      this.confirmando.set('');
    }
    await this.cargar();
  }
}
