import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { hoy, sumarDias, textoFechaCorta, textoHorario } from '../nucleo/fechas';
import { Api, errorApi } from '../nucleo/servicios';
import { ESTADOS } from './mis-reservas';

interface FilaReserva {
  id: string; codigo: string; espacio: string; departamento: string; nombre: string; telefono: string;
  inicio: string; fin: string; estado: string; creada_por: string;
}

/**
 * El administrador consulta quién reservó cada espacio (solo lectura).
 * No puede cancelar reservas: para liberar un espacio usa un bloqueo con aviso (Reglas de uso).
 */
@Component({
  selector: 'app-admin-reservas',
  imports: [FormsModule],
  template: `
    <h1>Reservas del condominio</h1>
    <p class="mensaje info">Vista de consulta. Para liberar un espacio por mantención usa un bloqueo en «Reglas de uso»: avisa a los residentes afectados.</p>
    <div class="rejilla filtros">
      <div class="campo"><label for="desde">Desde</label><input id="desde" type="date" [(ngModel)]="desde" (change)="cargar()"></div>
      <div class="campo"><label for="hasta">Hasta</label><input id="hasta" type="date" [(ngModel)]="hasta" (change)="cargar()"></div>
      <div class="campo">
        <label for="espacio">Espacio</label>
        <select id="espacio" [(ngModel)]="espacio" (change)="cargar()">
          <option value="">Todos</option>
          @for (e of espacios; track e.id) { <option [value]="e.id">{{ e.nombre }}</option> }
        </select>
      </div>
      <div class="campo">
        <label for="estado">Estado</label>
        <select id="estado" [(ngModel)]="estado" (change)="cargar()">
          <option value="">Todos</option>
          @for (k of estadosLista; track k) { <option [value]="k">{{ estados[k] }}</option> }
        </select>
      </div>
    </div>
    @if (error()) { <p class="mensaje error" role="alert">{{ error() }}</p> }
    @if (filas().length) {
      <div class="tabla-envoltura">
        <table>
          <caption class="solo-lectores">Reservas del período seleccionado</caption>
          <thead>
            <tr><th scope="col">Fecha</th><th scope="col">Horario</th><th scope="col">Espacio</th><th scope="col">Reservó</th>
                <th scope="col">Departamento</th><th scope="col">Estado</th></tr>
          </thead>
          <tbody>
            @for (r of filas(); track r.id) {
              <tr>
                <td>{{ fecha(r.inicio) }}</td>
                <td>{{ horario(r.inicio, r.fin) }}</td>
                <td>{{ r.espacio }}<br><span class="ayuda">{{ r.codigo }}</span></td>
                <td>{{ r.nombre }}<br><span class="ayuda">Tel. {{ r.telefono }}</span>
                  @if (r.creada_por === 'conserje') { <br><span class="ayuda">Reserva presencial</span> }</td>
                <td>{{ r.departamento }}</td>
                <td><span [class]="'estado ' + r.estado">{{ estados[r.estado] }}</span></td>
              </tr>
            }
          </tbody>
        </table>
      </div>
      <p class="ayuda">Se muestran hasta 200 reservas, las más recientes primero.</p>
    } @else if (!error()) {
      <p class="ayuda">No hay reservas con esos filtros.</p>
    }
  `,
  styles: `
    .filtros { grid-template-columns: repeat(4, minmax(0, 1fr)); }
    @media (max-width: 760px) { .filtros { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
    .tabla-envoltura { overflow-x: auto; }
    .solo-lectores { position: absolute; left: -9999px; }
  `,
})
export class AdminReservas implements OnInit {
  private api = inject(Api);
  protected desde = sumarDias(hoy(), -30);
  protected hasta = sumarDias(hoy(), 30);
  protected espacio = '';
  protected estado = '';
  protected espacios: { id: string; nombre: string }[] = [];
  protected estados = ESTADOS;
  protected estadosLista = ['confirmada', 'usada', 'cancelada', 'inasistencia'];
  protected filas = signal<FilaReserva[]>([]);
  protected error = signal('');
  protected fecha = textoFechaCorta;
  protected horario = textoHorario;

  async ngOnInit(): Promise<void> {
    try {
      this.espacios = await this.api.get<{ id: string; nombre: string }[]>('/espacios');
    } catch { /* el filtro por espacio es opcional */ }
    await this.cargar();
  }

  protected async cargar(): Promise<void> {
    try {
      this.error.set('');
      this.filas.set(await this.api.get<FilaReserva[]>('/admin/reservas', {
        desde: this.desde, hasta: this.hasta, espacio_id: this.espacio, estado: this.estado,
      }));
    } catch (e) {
      this.error.set(errorApi(e).mensaje);
    }
  }
}
