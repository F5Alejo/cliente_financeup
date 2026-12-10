import { Component, OnInit, inject, input, signal } from '@angular/core';
import { Observable } from 'rxjs';
import { mensajeDeError } from '../../services/api';
import { ToastService } from '../../shared/services/toast';

export interface Retirado {
  id: number;
  nombre: string;
  detalle: string;
}

/** Lista de lo retirado (cursos u ofertas) con botón para reactivarlo. */
@Component({
  selector: 'app-retirados',
  template: `
    <div class="card-head">
      <div>
        <h2 class="card-title">{{ titulo() }}</h2>
        <p class="card-hint">Siguen guardados; reactívalos para que vuelvan a verse.</p>
      </div>
    </div>
    <div class="card-body">
      @if (error()) { <p class="form-error" role="alert">{{ error() }}</p> }
      @if (cargando()) {
        <p>Cargando…</p>
      } @else if (lista().length === 0) {
        <p class="card-hint">No hay nada retirado.</p>
      } @else {
        <ul class="lista-retirados">
          @for (r of lista(); track r.id) {
            <li>
              <span class="cell-strong">{{ r.nombre }}</span>
              @if (r.detalle) { <span class="cell-sub">{{ r.detalle }}</span> }
              <button type="button" class="btn btn-secondary" [disabled]="ocupado()" (click)="reactivar(r)">Reactivar</button>
            </li>
          }
        </ul>
      }
    </div>
  `,
  styles: `
    .lista-retirados { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
    .lista-retirados li { display: flex; align-items: center; gap: 12px; }
    .lista-retirados .btn { margin-left: auto; }
  `,
})
export class RetiradosComponent implements OnInit {
  private toast = inject(ToastService);
  titulo = input.required<string>();
  listar = input.required<() => Observable<Retirado[]>>();
  reactivarFn = input.required<(id: number) => Observable<unknown>>();
  lista = signal<Retirado[]>([]);
  cargando = signal(false);
  ocupado = signal(false);
  error = signal('');

  ngOnInit() { this.cargar(); }

  cargar() {
    this.cargando.set(true);
    this.listar()().subscribe({
      next: (l) => { this.lista.set(l); this.cargando.set(false); },
      error: (e) => { this.cargando.set(false); this.error.set(mensajeDeError(e)); },
    });
  }

  reactivar(r: Retirado) {
    if (this.ocupado()) return;
    this.ocupado.set(true);
    this.error.set('');
    this.reactivarFn()(r.id).subscribe({
      next: () => { this.ocupado.set(false); this.toast.success(`Se reactivó «${r.nombre}».`); this.cargar(); },
      error: (e) => { this.ocupado.set(false); this.error.set(mensajeDeError(e)); },
    });
  }
}
