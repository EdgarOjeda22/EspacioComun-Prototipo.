import { Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { DatosSolicitante, errorSolicitante, solicitanteInicial } from '../componentes/datos-solicitante';
import { textoFecha, textoHorario } from '../nucleo/fechas';
import { Departamento, Disponibilidad, Reserva, Solicitante } from '../nucleo/modelos';
import { Api, errorApi, Sesion } from '../nucleo/servicios';

/** HU02 · Reservar con confirmación (tercer paso: catálogo → calendario → confirmar). */
@Component({
  selector: 'app-confirmar',
  imports: [DatosSolicitante, FormsModule, RouterLink],
  template: `
    <h1>Confirmar reserva</h1>
    @if (datos(); as d) {
      <dl class="tarjeta resumen">
        <div><dt>Espacio</dt><dd>{{ d.espacio.nombre }}</dd></div>
        <div><dt>Fecha</dt><dd class="capital">{{ fecha(inicioActual()) }}</dd></div>
        <div><dt>Horario</dt><dd>{{ horario() }}</dd></div>
        @if (reserva(); as r) {
          <div><dt>Departamento</dt><dd>{{ esConserje() ? r.departamento : departamentoPropio() }}</dd></div>
          <div><dt>Reservado por</dt><dd>{{ solicitante.nombre }}</dd></div>
          <div><dt>RUT</dt><dd>{{ solicitante.rut }}</dd></div>
          <div><dt>Teléfono</dt><dd>{{ solicitante.telefono }}</dd></div>
        }
      </dl>
      @if (!reserva()) {
        <form id="datos-reserva" class="tarjeta" (ngSubmit)="confirmar()">
          <h2>Datos de quien reserva</h2>
          <app-datos-solicitante [datos]="solicitante" [propio]="!esConserje()">
            <div class="campo">
              <label for="departamento">Departamento</label>
              @if (esConserje()) {
                <select id="departamento" [(ngModel)]="departamentoId" name="departamento" required>
                  <option value="" disabled>Elige el departamento</option>
                  @for (dep of departamentos(); track dep.id) {
                    <option [value]="dep.id">{{ dep.torre ? 'Torre ' + dep.torre + ' · ' : '' }}{{ dep.numero }}</option>
                  }
                </select>
                <small class="ayuda">La reserva queda a nombre del departamento, con registro de que la creó conserjería.</small>
              } @else {
                <input id="departamento" [value]="departamentoPropio()" readonly>
                <small class="ayuda">Es el de tu cuenta.</small>
              }
            </div>
          </app-datos-solicitante>
        </form>
      }
      <div class="tarjeta reglas">
        <h2>Reglas que aplican</h2>
        @if (semana(); as s) { <p>Te {{ s.restantes === 1 ? 'queda' : 'quedan' }} {{ s.restantes }} de {{ s.maximo }} reservas esta semana.</p> }
        <p>Puedes cancelar hasta {{ d.regla.plazo_cancelacion_horas }} h antes.</p>
      </div>
      @if (reserva(); as r) {
        <div class="mensaje exito" role="status">
          <strong>Reserva confirmada</strong><br>
          Te enviamos un correo con el detalle y un enlace para cancelar.<br>
          Código: {{ r.codigo }}
        </div>
        <div class="acciones">
          @if (esConserje()) {
            <a class="boton" routerLink="/agenda">Ir a la agenda</a>
          } @else {
            <a class="boton" routerLink="/mis-reservas">Ver mis reservas</a>
          }
          <a class="boton secundario" [routerLink]="['/espacios', espacio()]" [queryParams]="volverParams()">Volver al calendario</a>
        </div>
      } @else {
        @if (error()) {
          <div class="mensaje error" role="alert">
            {{ error() }}
            @if (sugerencias().length) {
              <p>Bloques libres que te sugerimos:</p>
              <ul class="sugerencias">
                @for (s of sugerencias(); track s.inicio) {
                  <li><button type="button" class="secundario" (click)="usarSugerencia(s.inicio)">{{ fecha(s.inicio) }}, {{ horarioDe(s.inicio, s.fin) }}</button></li>
                }
              </ul>
            }
          </div>
        }
        <div class="acciones columna">
          <button type="submit" form="datos-reserva" [disabled]="enviando()">Confirmar reserva</button>
          <a class="boton secundario" [routerLink]="['/espacios', espacio()]" [queryParams]="volverParams()">Volver al calendario</a>
        </div>
      }
    } @else if (error()) {
      <p class="mensaje error" role="alert">{{ error() }}</p>
    }
  `,
  styles: `
    .resumen div { margin-bottom: 8px; } dt { color: var(--ayuda); font-size: 14px; } dd { margin: 0; font-weight: 700; font-size: 18px; }
    .capital { } form h2 { margin-top: 0; }
    .reglas { background: var(--gris-claro); border: 0; } .reglas p { margin: 0 0 4px; }
    .columna { flex-direction: column; max-width: 480px; }
    .sugerencias { list-style: none; padding: 0; display: flex; flex-wrap: wrap; gap: 8px; }
  `,
})
export class Confirmar implements OnInit {
  private api = inject(Api);
  private router = inject(Router);
  private sesion = inject(Sesion);
  readonly espacio = input.required<string>();
  readonly inicio = input.required<string>();
  readonly presencial = input<string>();
  protected inicioActual = signal('');
  protected datos = signal<Disponibilidad | null>(null);
  protected departamentos = signal<Departamento[]>([]);
  protected departamentoId = '';
  protected solicitante: Solicitante = solicitanteInicial(this.sesion.usuario());
  protected reserva = signal<Reserva | null>(null);
  protected error = signal('');
  protected sugerencias = signal<{ inicio: string; fin: string }[]>([]);
  protected enviando = signal(false);
  protected fecha = textoFecha;
  protected horarioDe = textoHorario;
  protected esConserje = computed(() => this.sesion.usuario()?.rol === 'conserje');
  protected departamentoPropio = computed(() => {
    const u = this.sesion.usuario();
    return u?.torre ? `Torre ${u.torre} · ${u.numero}` : (u?.numero ?? '');
  });
  protected bloque = computed(() => this.datos()?.dias.flatMap((d) => d.bloques)
    .find((b) => new Date(b.inicio).getTime() === new Date(this.inicioActual()).getTime()));
  protected horario = computed(() => {
    const b = this.bloque();
    return b ? textoHorario(b.inicio, b.fin) : '';
  });
  protected volverParams = computed(() => ({
    dia: new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santiago' }).format(new Date(this.inicioActual() || Date.now())),
    ...(this.presencial() ? { presencial: 1 } : {}),
  }));
  protected semana = computed(() => {
    const s = this.datos()?.semanas[0];
    return s ? { restantes: Math.max(0, s.maximo - s.usadas), maximo: s.maximo } : null;
  });

  async ngOnInit(): Promise<void> {
    this.inicioActual.set(this.inicio());
    await this.cargar();
    if (this.esConserje()) this.departamentos.set(await this.api.get<Departamento[]>('/auth/departamentos'));
  }

  private async cargar(): Promise<void> {
    const dia = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santiago' }).format(new Date(this.inicioActual()));
    try {
      this.datos.set(await this.api.get<Disponibilidad>(`/espacios/${this.espacio()}/disponibilidad`, { desde: dia }));
    } catch (e) {
      this.error.set(errorApi(e).mensaje);
    }
  }

  protected async usarSugerencia(inicio: string): Promise<void> {
    this.inicioActual.set(inicio);
    this.error.set('');
    this.sugerencias.set([]);
    await this.cargar();
    await this.router.navigate([], { queryParams: { inicio }, queryParamsHandling: 'merge', replaceUrl: true });
  }

  protected async confirmar(): Promise<void> {
    if (this.enviando()) return;
    const falta = errorSolicitante(this.solicitante)
      || (this.esConserje() && !this.departamentoId ? 'Elige el departamento que pide la reserva.' : '');
    if (falta) { this.sugerencias.set([]); this.error.set(falta); return; }
    this.enviando.set(true);
    this.error.set('');
    this.sugerencias.set([]);
    try {
      this.reserva.set(await this.api.post<Reserva>('/reservas', {
        espacio_id: this.espacio(), inicio: this.inicioActual(), solicitante: this.solicitante,
        ...(this.esConserje() ? { departamento_id: this.departamentoId } : {}),
      }));
      await this.cargar();
    } catch (e) {
      const err = errorApi(e);
      this.error.set(err.mensaje);
      this.sugerencias.set(err.sugerencias ?? []);
    } finally {
      this.enviando.set(false);
    }
  }
}
