import { Component, OnInit, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Observable, forkJoin } from 'rxjs';
import { mensajeDeError } from '../../../services/api';
import { DetalleAdmin, EducacionService, LeccionAdmin } from '../../../services/educacion';
import { markdownASeguro } from '../../../shared/markdown-simple';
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

  /** Mueve una fila una posición y renumera 1..n; solo guarda las filas cuyo orden cambió. */
  private mover<T extends { orden: number }>(lista: T[], i: number, paso: -1 | 1, guardar: (f: T) => Observable<unknown>) {
    const j = i + paso;
    if (this.ocupado() || j < 0 || j >= lista.length) return;
    const nueva = [...lista];
    [nueva[i], nueva[j]] = [nueva[j], nueva[i]];
    const cambios = nueva.map((f, k) => ({ ...f, orden: k + 1 })).filter((f, k) => f.orden !== nueva[k].orden || lista[k] !== nueva[k]);
    this.guardar(forkJoin(cambios.map(guardar)));
  }

  moverLeccion(i: number, paso: -1 | 1) {
    this.mover(this.lecciones(), i, paso, (f) => this.servicio.guardarLeccion(this.curso(), f));
  }

  moverDetalle(i: number, paso: -1 | 1) {
    this.mover(this.detalles(), i, paso, (f) => this.servicio.guardarDetalle(this.curso(), f));
  }

  /** Crea las 4 clases base (video, lectura, video + lectura y quiz); solo si el curso no tiene clases activas. */
  aplicarPlantilla() {
    if (this.ocupado() || this.lecciones().some((l) => l.activo)) return;
    const base = (this.lecciones().at(-1)?.orden ?? 0) + 1;
    const clase = (n: number, tipo: LeccionAdmin['tipo'], titulo: string, extra: Partial<LeccionAdmin>): LeccionAdmin => ({
      id: 0, titulo, tipo, resumen: '', cuerpo: '', url_video: '', minutos: 5, orden: base + n, activo: true, ...extra,
    });
    const texto = '## Tema\n\nEscribe aquí el artículo de la clase.';
    this.guardar(forkJoin([
      clase(0, 'video', 'Video de introducción', { url_video: 'flower.mp4' }),
      clase(1, 'lectura', 'Lectura', { cuerpo: texto }),
      clase(2, 'video_lectura', 'Video y lectura', { url_video: 'flower.mp4', cuerpo: texto }),
      clase(3, 'quiz', 'Cuestionario', {}),
    ].map((d) => this.servicio.guardarLeccion(this.curso(), d))));
  }

  /** Vista previa del artículo con el mismo Markdown seguro que ve el alumno. */
  vistaPrevia() { return markdownASeguro(this.leccion()?.cuerpo); }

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
