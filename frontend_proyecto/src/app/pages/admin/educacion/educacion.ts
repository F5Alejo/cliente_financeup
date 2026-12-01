import { Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { Observable } from 'rxjs';
import { mensajeDeError } from '../../../services/api';
import { EditorEscuelasComponent } from './editor-escuelas';
import { EditorInstructoresComponent } from './editor-instructores';
import { EditorTemarioComponent } from './editor-temario';
import { EditorTextosComponent } from './editor-textos';
import { EducacionService, InstructorAdmin } from '../../../services/educacion';
import { Curso, FormatoCurso, NivelCurso } from '../../educacion/educacion/educacion.model';
import { IconComponent } from '../../../shared/components/icon/icon';
import { KpiComponent } from '../../../shared/components/kpi/kpi';
import { ModalComponent } from '../../../shared/components/modal/modal';
import { AccionMenu, RowMenuComponent } from '../../../shared/components/row-menu/row-menu';
import { CeldaTablaDirective, ColumnaTabla, TablaAdminComponent } from '../../../shared/components/tabla-admin/tabla-admin';
import { ToastService } from '../../../shared/services/toast';
import { enlazarConShell } from '../../../shared/utils/lista';

interface FilaCurso {
  curso: Curso;
  escuelaId: number;
  escuela: string;
}

interface ModalCurso {
  tipo: 'formulario' | 'eliminar';
  fila: FilaCurso | null;
}

const CLASE_NIVEL: Record<NivelCurso, string> = {
  Básico: 'badge-activo',
  Intermedio: 'badge-pendiente',
  Avanzado: 'badge-suspendido',
};
// Las mismas que acepta la base (CHECK de modulo_educativo.categoria)
const CATEGORIAS = [
  { id: 'fundamentos', nombre: 'Fundamentos' },
  { id: 'credito', nombre: 'Crédito' },
  { id: 'ahorro', nombre: 'Ahorro' },
  { id: 'deuda', nombre: 'Deuda' },
  { id: 'fraude', nombre: 'Fraude' },
];
const MENSAJES_ERROR: Record<string, string> = {
  titulo: 'Escribe un título de al menos 3 caracteres.',
  escuela: 'Selecciona la escuela del curso.',
};

@Component({
  selector: 'app-admin-educacion',
  imports: [EditorEscuelasComponent, EditorInstructoresComponent, EditorTemarioComponent, EditorTextosComponent, FormsModule, ReactiveFormsModule, IconComponent, KpiComponent, ModalComponent, RowMenuComponent, TablaAdminComponent, CeldaTablaDirective],
  templateUrl: './educacion.html',
  styleUrl: './educacion.css',
})
export class AdminEducacionComponent {
  private educacionService = inject(EducacionService);
  private toastService = inject(ToastService);
  private router = inject(Router);
  private fb = inject(FormBuilder).nonNullable;

  readonly niveles: NivelCurso[] = ['Básico', 'Intermedio', 'Avanzado'];
  readonly formatos: FormatoCurso[] = ['Video', 'Artículo', 'Quiz'];
  readonly categorias = CATEGORIAS;
  readonly claseNivel = CLASE_NIVEL;
  readonly columnas: ColumnaTabla<FilaCurso>[] = [
    { clave: 'curso', titulo: 'Curso', ordenable: true, valor: (f) => f.curso.titulo },
    { clave: 'nivel', titulo: 'Nivel', ordenable: true, valor: (f) => f.curso.nivel },
    { clave: 'formato', titulo: 'Formato', ordenable: true, valor: (f) => f.curso.formato },
    { clave: 'duracion', titulo: 'Duración', valor: (f) => f.curso.duracion || null },
    { clave: 'estudiantes', titulo: 'Estudiantes', ordenable: true, derecha: true, valor: (f) => f.curso.estudiantes },
    { clave: 'acciones', titulo: 'Acciones', acciones: true },
  ];
  readonly accionesCurso: AccionMenu[] = [
    { id: 'ver', etiqueta: 'Ver en el sitio', icono: 'eye' },
    { id: 'temario', etiqueta: 'Editar temario', icono: 'pencil' },
    { id: 'editar', etiqueta: 'Editar', icono: 'pencil' },
    { id: 'eliminar', etiqueta: 'Retirar del catálogo', icono: 'trash', peligro: true, separador: true },
  ];
  readonly identificar = (f: FilaCurso) => f.curso.id;
  readonly buscarCurso = (f: FilaCurso) => `${f.curso.titulo} ${f.escuela}`;

  // Lista real: sale del catálogo del MID (GET /v1/cursos)
  escuelas = computed(() =>
    this.educacionService.escuelas().map((e) => ({ id: e.id, nombre: e.nombre }))
  );
  filas = computed<FilaCurso[]>(() =>
    this.educacionService.escuelas().flatMap((e) =>
      e.cursos.map((curso) => ({ curso, escuelaId: e.id, escuela: e.nombre }))
    )
  );
  cargando = this.educacionService.cargando;
  error = this.educacionService.error;
  busqueda = signal('');
  filtroEscuela = signal(0);
  filtroNivel = signal<NivelCurso | ''>('');
  temario = signal<{ id: number; titulo: string } | null>(null);
  modal = signal<ModalCurso | null>(null);
  errorModal = signal('');
  enviando = signal(false);

  instructores = signal<InstructorAdmin[]>([]);
  formulario = this.fb.group({
    escuela: [0, Validators.min(1)],
    titulo: ['', [Validators.required, Validators.minLength(3)]],
    descripcion: [''],
    categoria: ['fundamentos'],
    nivel: ['Básico' as NivelCurso],
    formato: ['Video' as FormatoCurso],
    duracion: [''],
    portada: ['', Validators.pattern(/^\/?assets\/(?:[\w-]+\/)*[\w.-]+\.(?:webp|png|jpe?g|svg|gif|avif)$/i)],
    idInstructor: [0],
    certificado: [false],
    estudiantes: [0, [Validators.required, Validators.min(0), Validators.pattern(/^\d+$/)]],
    calificacion: [0, [Validators.required, Validators.min(0), Validators.max(5)]],
  });

  totalCursos = computed(() => this.filas().length);
  totalEstudiantes = computed(() => this.filas().reduce((suma, f) => suma + f.curso.estudiantes, 0));
  calificacionPromedio = computed(() => {
    const cursos = this.filas().filter((f) => f.curso.calificacion > 0);
    return cursos.length ? (cursos.reduce((s, f) => s + f.curso.calificacion, 0) / cursos.length).toFixed(1) : '—';
  });
  conCertificado = computed(() => this.filas().filter((f) => f.curso.certificado).length);

  filtroAdicional = computed(() => {
    const escuela = this.filtroEscuela();
    const nivel = this.filtroNivel();
    if (!escuela && !nivel) return null;
    return (f: FilaCurso) => (!escuela || f.escuelaId === escuela) && (!nivel || f.curso.nivel === nivel);
  });

  constructor() {
    if (this.educacionService.escuelas().length === 0) {
      this.cargar();
    }
    enlazarConShell(
      (texto) => this.busqueda.set(texto),
      () => this.abrirFormulario()
    );
  }

  cargar(): void {
    this.educacionService.cargarCatalogo();
  }

  limpiarFiltrosAdicionales(): void {
    this.filtroEscuela.set(0);
    this.filtroNivel.set('');
  }

  alElegirAccion(id: string, fila: FilaCurso): void {
    if (id === 'temario') this.temario.set(fila.curso);
    if (id === 'ver') this.router.navigate(['/educacion/curso', fila.curso.id]);
    if (id === 'editar') this.abrirFormulario(fila);
    if (id === 'eliminar') {
      this.errorModal.set('');
      this.modal.set({ tipo: 'eliminar', fila });
    }
  }

  abrirFormulario(fila: FilaCurso | null = null): void {
    this.errorModal.set('');
    this.educacionService.instructoresActivos().subscribe({
      next: (lista) => this.instructores.set(lista ?? []),
      error: (e) => this.errorModal.set(mensajeDeError(e)),
    });
    this.formulario.reset({
      portada: fila?.curso.portadaEditada ?? '',
      idInstructor: fila?.curso.idInstructor ?? 0,
      certificado: fila?.curso.certificado ?? false,
      estudiantes: fila?.curso.estudiantes ?? 0,
      calificacion: fila?.curso.calificacion ?? 0,
      escuela: fila?.escuelaId ?? this.escuelas()[0]?.id ?? 0,
      titulo: fila?.curso.titulo ?? '',
      descripcion: fila?.curso.descripcion ?? '',
      categoria: fila?.curso.categoria || 'fundamentos',
      nivel: fila?.curso.nivel ?? 'Básico',
      formato: fila?.curso.formato ?? 'Video',
      duracion: fila?.curso.duracion ?? '',
    });
    this.modal.set({ tipo: 'formulario', fila });
  }

  cerrarModal(): void {
    this.modal.set(null);
  }

  errorDe(campo: 'titulo' | 'escuela'): string {
    const control = this.formulario.controls[campo];
    return control.touched && control.invalid ? MENSAJES_ERROR[campo] : '';
  }

  guardar(): void {
    const valores = this.formulario.getRawValue();

    if (this.formulario.invalid || valores.titulo.trim().length < 3) {
      this.formulario.markAllAsTouched();
      this.errorModal.set('Revisa los campos marcados.');
      return;
    }

    const fila = this.modal()?.fila;
    this.ejecutar(
      this.educacionService.guardarCurso({ ...valores, idEscuela: valores.escuela }, fila?.curso.id),
      fila ? 'Curso actualizado.' : 'Curso publicado. Ya puedes añadir clases.',
      (resultado) => { if (!fila) this.temario.set({ id: resultado.id, titulo: valores.titulo }); }
    );
  }

  confirmarEliminacion(): void {
    const fila = this.modal()?.fila;
    if (!fila) return;
    this.ejecutar(this.educacionService.retirarCurso(fila.curso.id), `Se retiró «${fila.curso.titulo}» del catálogo.`);
  }

  /** Manda la petición; si sale bien cierra el modal, si no deja el error del MID en el modal. */
  private ejecutar<T>(peticion: Observable<T>, exito: string, alGuardar?: (datos: T) => void): void {
    this.enviando.set(true);
    this.errorModal.set('');
    peticion.subscribe({
      next: (datos) => {
        this.enviando.set(false);
        this.toastService.success(exito);
        this.cerrarModal();
        alGuardar?.(datos);
      },
      error: (error) => {
        this.enviando.set(false);
        this.errorModal.set(mensajeDeError(error));
      },
    });
  }
}
