import { Component, OnInit, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Observable, forkJoin } from 'rxjs';
import { mensajeDeError } from '../../../services/api';
import { DetalleAdmin, EducacionService, LeccionAdmin } from '../../../services/educacion';
import { EditorQuizComponent } from './editor-quiz';

@Component({
  selector: 'app-editor-temario',
  imports: [EditorQuizComponent, FormsModule],
  templateUrl: './editor-temario.html',
})
export class EditorTemarioComponent implements OnInit {
  readonly curso = input.required<number>();
  private servicio = inject(EducacionService);
  lecciones = signal<LeccionAdmin[]>([]);
  detalles = signal<DetalleAdmin[]>([]);
  leccion = signal<LeccionAdmin | null>(null);
  detalle = signal<DetalleAdmin | null>(null);
  ocupado = signal(false);
  error = signal('');
  /** Clase tipo quiz cuyas preguntas se están editando. */
  quizDe = signal<LeccionAdmin | null>(null);

  ngOnInit() { this.cargar(); }

  cargar() {
    this.ocupado.set(true);
    this.error.set('');
    forkJoin({
      lecciones: this.servicio.leccionesAdmin(this.curso()),
      detalles: this.servicio.detallesAdmin(this.curso()),
    }).subscribe({
      next: (datos) => {
        this.lecciones.set(datos.lecciones);
        this.detalles.set(datos.detalles);
        this.ocupado.set(false);
      },
      error: (e) => this.mostrarError(e),
    });
  }

  editarLeccion(fila?: LeccionAdmin) {
    this.detalle.set(null);
    this.leccion.set(fila ? { ...fila } : {
      id: 0, titulo: '', tipo: 'lectura', resumen: '', cuerpo: '', url_video: '',
      minutos: 0, orden: (this.lecciones().at(-1)?.orden ?? 0) + 1, activo: true,
    });
  }

  editarDetalle(fila?: DetalleAdmin) {
    this.leccion.set(null);
    this.detalle.set(fila ? { ...fila } : {
      id: 0, tipo: 'aprendizaje', texto: '', orden: (this.detalles().at(-1)?.orden ?? 0) + 1, activo: true,
    });
  }

  guardarLeccion(d: LeccionAdmin) { this.guardar(this.servicio.guardarLeccion(this.curso(), d)); }
  guardarDetalle(d: DetalleAdmin) { this.guardar(this.servicio.guardarDetalle(this.curso(), d)); }
  retirarLeccion(id: number) { this.guardar(this.servicio.retirarLeccion(id)); }
  retirarDetalle(id: number) { this.guardar(this.servicio.retirarDetalle(id)); }

  private guardar(peticion: Observable<unknown>) {
    if (this.ocupado()) return;
    this.ocupado.set(true);
    peticion.subscribe({
      next: () => {
        this.leccion.set(null);
        this.detalle.set(null);
        this.servicio.cargarCatalogo();
        this.cargar();
      },
      error: (e) => this.mostrarError(e),
    });
  }

  private mostrarError(e: unknown) {
    this.ocupado.set(false);
    this.error.set(mensajeDeError(e));
  }
}
