import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Observable } from 'rxjs';
import { mensajeDeError } from '../../../services/api';
import { EducacionService, EscuelaAdmin } from '../../../services/educacion';
import { ToastService } from '../../../shared/services/toast';

/** Escuelas de Educación: listar, crear, editar, retirar y reactivar. */
@Component({
  selector: 'app-editor-escuelas',
  imports: [FormsModule],
  templateUrl: './editor-escuelas.html',
  styleUrl: './editores.css',
})
export class EditorEscuelasComponent implements OnInit {
  private servicio = inject(EducacionService);
  private toast = inject(ToastService);
  escuelas = signal<EscuelaAdmin[]>([]);
  escuela = signal<EscuelaAdmin | null>(null);
  cargando = signal(false);
  ocupado = signal(false);
  error = signal('');

  ngOnInit() { this.cargar(); }

  cargar() {
    this.cargando.set(true);
    this.error.set('');
    this.servicio.escuelasAdmin().subscribe({
      next: (lista) => {
        this.escuelas.set(lista ?? []);
        this.cargando.set(false);
      },
      error: (e) => {
        this.cargando.set(false);
        this.error.set(mensajeDeError(e));
      },
    });
  }

  editar(fila?: EscuelaAdmin) {
    this.error.set('');
    this.escuela.set(fila ? { ...fila } : {
      id: 0, nombre: '', descripcion: '', slug: '', activo: true,
      orden: Math.max(0, ...this.escuelas().map((e) => e.orden)) + 1,
    });
  }

  guardar(datos: EscuelaAdmin) {
    this.ejecutar(this.servicio.guardarEscuela({ ...datos, slug: datos.slug.trim() }), datos.id ? 'Escuela actualizada.' : 'Escuela creada.');
  }

  retirar(fila: EscuelaAdmin) {
    this.ejecutar(this.servicio.retirarEscuela(fila.id), `Se retiró la escuela «${fila.nombre}».`);
  }

  reactivar(fila: EscuelaAdmin) {
    this.ejecutar(this.servicio.guardarEscuela({ ...fila, activo: true }), `La escuela «${fila.nombre}» vuelve a estar activa.`);
  }

  private ejecutar(peticion: Observable<unknown>, exito: string) {
    if (this.ocupado()) return;
    this.ocupado.set(true);
    this.error.set('');
    peticion.subscribe({
      next: () => {
        this.ocupado.set(false);
        this.escuela.set(null);
        this.toast.success(exito);
        this.cargar();
      },
      error: (e) => {
        this.ocupado.set(false);
        this.error.set(mensajeDeError(e));
      },
    });
  }
}
