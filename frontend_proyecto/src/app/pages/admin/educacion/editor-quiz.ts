import { Component, effect, inject, input, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Observable, forkJoin } from 'rxjs';
import { mensajeDeError } from '../../../services/api';
import { EducacionService, OpcionAdmin, PreguntaAdmin } from '../../../services/educacion';

/**
 * Preguntas del cuestionario de una clase tipo quiz.
 * Cada pregunta se guarda con sus opciones; debe quedar exactamente una correcta.
 */
@Component({
  selector: 'app-editor-quiz',
  imports: [FormsModule],
  templateUrl: './editor-quiz.html',
  styleUrl: './editores.css',
})
export class EditorQuizComponent {
  readonly leccion = input.required<number>();
  private servicio = inject(EducacionService);
  preguntas = signal<PreguntaAdmin[]>([]);
  pregunta = signal<PreguntaAdmin | null>(null);
  ocupado = signal(false);
  error = signal('');

  constructor() {
    // Si cambia la clase elegida se vuelven a pedir sus preguntas
    effect(() => {
      this.leccion();
      untracked(() => {
        this.pregunta.set(null);
        this.cargar();
      });
    });
  }

  cargar() {
    this.ocupado.set(true);
    this.error.set('');
    this.servicio.preguntasAdmin(this.leccion()).subscribe({
      next: (lista) => {
        this.preguntas.set(lista ?? []);
        this.ocupado.set(false);
      },
      error: (e) => this.mostrarError(e),
    });
  }

  editar(fila?: PreguntaAdmin) {
    this.error.set('');
    if (fila) {
      this.pregunta.set({ ...fila, opciones: fila.opciones.map((o) => ({ ...o })) });
      return;
    }
    const opcion = (orden: number, correcta: boolean): OpcionAdmin => ({ id: 0, texto: '', es_correcta: correcta, orden, activo: true });
    this.pregunta.set({
      id: 0, enunciado: '', explicacion: '', activo: true,
      orden: Math.max(0, ...this.preguntas().map((p) => p.orden)) + 1,
      opciones: [opcion(1, true), opcion(2, false), opcion(3, false)],
    });
  }

  agregarOpcion(d: PreguntaAdmin) {
    const orden = Math.max(0, ...d.opciones.map((o) => o.orden)) + 1;
    d.opciones = [...d.opciones, { id: 0, texto: '', es_correcta: false, orden, activo: true }];
  }

  /** Una opción guardada se retira; una nueva se quita del formulario. */
  quitarOpcion(d: PreguntaAdmin, opcion: OpcionAdmin) {
    if (opcion.id) {
      opcion.activo = false;
      opcion.es_correcta = false;
    } else {
      d.opciones = d.opciones.filter((o) => o !== opcion);
    }
  }

  marcarCorrecta(d: PreguntaAdmin, elegida: OpcionAdmin) {
    d.opciones.forEach((o) => (o.es_correcta = o === elegida));
  }

  /** Lo mismo que revisa el MID, para avisar antes de enviar. */
  problema(d: PreguntaAdmin): string {
    const activas = d.opciones.filter((o) => o.activo);
    if (activas.length < 2) return 'La pregunta necesita al menos 2 opciones.';
    if (activas.some((o) => !o.texto.trim())) return 'Escribe el texto de cada opción.';
    if (activas.filter((o) => o.es_correcta).length !== 1) return 'Marca exactamente una opción correcta.';
    return '';
  }

  guardar(d: PreguntaAdmin) {
    const problema = this.problema(d);
    if (problema) {
      this.error.set(problema);
      return;
    }
    this.ejecutar(this.servicio.guardarPregunta(this.leccion(), d));
  }

  retirar(fila: PreguntaAdmin) {
    this.ejecutar(this.servicio.retirarPregunta(fila.id));
  }

  reactivar(fila: PreguntaAdmin) {
    this.ejecutar(this.servicio.guardarPregunta(this.leccion(), { ...fila, activo: true }));
  }

  /** Mueve una pregunta una posición y renumera 1..n; solo guarda las filas cuyo orden cambió. */
  moverPregunta(i: number, paso: -1 | 1) {
    const lista = this.preguntas();
    const j = i + paso;
    if (this.ocupado() || j < 0 || j >= lista.length) return;
    const nueva = [...lista];
    [nueva[i], nueva[j]] = [nueva[j], nueva[i]];
    const cambios = nueva.map((f, k) => ({ ...f, orden: k + 1 })).filter((f, k) => f.orden !== nueva[k].orden || lista[k] !== nueva[k]);
    this.ejecutar(forkJoin(cambios.map((f) => this.servicio.guardarPregunta(this.leccion(), f))));
  }

  private ejecutar(peticion: Observable<unknown>) {
    if (this.ocupado()) return;
    this.ocupado.set(true);
    this.error.set('');
    peticion.subscribe({
      next: () => {
        this.pregunta.set(null);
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
