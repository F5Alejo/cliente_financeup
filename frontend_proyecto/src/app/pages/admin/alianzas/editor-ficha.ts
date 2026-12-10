import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Observable, forkJoin } from 'rxjs';

import { AlianzasService, FilaFicha, RecursoFicha, TipoDetalle } from '../../../services/alianzas';
import { mensajeDeError } from '../../../services/api';

/** Fila que se está editando y a qué parte de la ficha pertenece. */
interface Edicion {
  recurso: RecursoFicha;
  fila: FilaFicha;
}

export const TIPOS_DETALLE: readonly { valor: TipoDetalle; nombre: string }[] = [
  { valor: 'caracteristica', nombre: 'Característica' },
  { valor: 'requisito', nombre: 'Requisito' },
  { valor: 'documento', nombre: 'Documento' },
  { valor: 'perfil', nombre: 'Perfil' },
  { valor: 'etiqueta', nombre: 'Etiqueta' },
];

/** Detalles, tarifas y preguntas de una oferta: cada fila se guarda o se retira por separado. */
@Component({
  selector: 'app-editor-ficha',
  imports: [FormsModule],
  templateUrl: './editor-ficha.html',
  styleUrl: './editores-alianzas.css',
})
export class EditorFichaComponent implements OnInit {
  readonly oferta = input.required<number>();
  private servicio = inject(AlianzasService);

  readonly tiposDetalle = TIPOS_DETALLE;
  detalles = signal<FilaFicha[]>([]);
  tarifas = signal<FilaFicha[]>([]);
  preguntas = signal<FilaFicha[]>([]);
  edicion = signal<Edicion | null>(null);
  readonly secciones = computed(() => [
    { recurso: 'detalles' as RecursoFicha, titulo: 'Detalles', ayuda: 'Características, requisitos, documentos, perfiles y etiquetas.', boton: 'Añadir detalle', filas: this.detalles() },
    { recurso: 'tarifas' as RecursoFicha, titulo: 'Tarifas', ayuda: 'Concepto y valor, tal como los publica el aliado.', boton: 'Añadir tarifa', filas: this.tarifas() },
    { recurso: 'preguntas' as RecursoFicha, titulo: 'Preguntas frecuentes', ayuda: 'Se muestran en la pestaña Preguntas de la ficha.', boton: 'Añadir pregunta', filas: this.preguntas() },
  ]);
  ocupado = signal(false);
  error = signal('');

  ngOnInit() {
    this.cargar();
  }

  cargar() {
    this.ocupado.set(true);
    this.error.set('');
    forkJoin({
      detalles: this.servicio.filasFicha(this.oferta(), 'detalles'),
      tarifas: this.servicio.filasFicha(this.oferta(), 'tarifas'),
      preguntas: this.servicio.filasFicha(this.oferta(), 'preguntas'),
    }).subscribe({
      next: (datos) => {
        this.detalles.set(datos.detalles);
        this.tarifas.set(datos.tarifas);
        this.preguntas.set(datos.preguntas);
        this.ocupado.set(false);
      },
      error: (e) => this.mostrarError(e),
    });
  }

  nombreTipo(tipo?: TipoDetalle) {
    return TIPOS_DETALLE.find((t) => t.valor === tipo)?.nombre ?? '';
  }

  /** Texto corto de la fila para la lista y los aria-label. */
  resumen(fila: FilaFicha) {
    return fila.texto ?? fila.concepto ?? fila.pregunta ?? '';
  }

  editar(recurso: RecursoFicha, fila?: FilaFicha) {
    const lista = recurso === 'detalles' ? this.detalles() : recurso === 'tarifas' ? this.tarifas() : this.preguntas();
    const orden = (lista.at(-1)?.orden ?? 0) + 1;
    const nueva: FilaFicha =
      recurso === 'detalles'
        ? { id: 0, tipo: 'caracteristica', texto: '', orden }
        : recurso === 'tarifas'
          ? { id: 0, concepto: '', valor: '', orden }
          : { id: 0, pregunta: '', respuesta: '', orden };
    this.error.set('');
    this.edicion.set({ recurso, fila: fila ? { ...fila } : nueva });
  }

  guardarFila(edicion: Edicion) {
    this.guardar(this.servicio.guardarFila(this.oferta(), edicion.recurso, edicion.fila));
  }

  retirar(recurso: RecursoFicha, fila: FilaFicha) {
    this.guardar(this.servicio.retirarFila(this.oferta(), recurso, fila.id));
  }

  /** Mueve una fila una posición y renumera 1..n; solo guarda las filas cuyo orden cambió. */
  mover(recurso: RecursoFicha, i: number, paso: -1 | 1) {
    const lista = recurso === 'detalles' ? this.detalles() : recurso === 'tarifas' ? this.tarifas() : this.preguntas();
    const j = i + paso;
    if (this.ocupado() || j < 0 || j >= lista.length) return;
    const nueva = [...lista];
    [nueva[i], nueva[j]] = [nueva[j], nueva[i]];
    const cambios = nueva.map((f, k) => ({ ...f, orden: k + 1 })).filter((f, k) => f.orden !== nueva[k].orden);
    this.guardar(forkJoin(cambios.map((f) => this.servicio.guardarFila(this.oferta(), recurso, f))));
  }

  private guardar(peticion: Observable<unknown>) {
    if (this.ocupado()) return;
    this.ocupado.set(true);
    this.error.set('');
    peticion.subscribe({
      next: () => {
        this.edicion.set(null);
        // La vitrina muestra características, tarifas y perfiles: se recarga para verlos al cerrar
        this.servicio.cargarOfertas();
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
