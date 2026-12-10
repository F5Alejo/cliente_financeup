import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, Subscription, map, tap } from 'rxjs';

import { API_URL, mensajeDeError } from './api';
import { AuthService } from './auth';
import {
  AvanceCurso,
  Certificado,
  Clase,
  Curso,
  EscuelaCursos,
  FormatoCurso,
  Leccion,
  NivelCurso,
  TipoLeccion,
} from '../pages/educacion/educacion/educacion.model';

// ------------------------------------------------------------
// Cómo responde el MID (nombres en snake_case, textos en minúscula)
// ------------------------------------------------------------

interface CursoMid {
  contenido: string | null;
  id_instructor?: number;
  id: number;
  slug: string;
  titulo: string;
  imagen: string;
  categoria: string;
  nivel: string;
  formato: string;
  duracion: string;
  resumen_lecciones: string;
  certificado: boolean;
  nota_minima?: number;
  descripcion: string;
  // En el catálogo el instructor es solo el nombre; en el detalle es un objeto
  instructor: string | { nombre: string; cargo: string; iniciales: string };
  // Solo en el detalle (GET /cursos/:id)
  actualizado?: string;
  aprenderas?: string[];
  requisitos?: string[];
  progreso?: number;
  lecciones?: LeccionMid[];
}

interface LeccionMid {
  id: number;
  titulo: string;
  tipo: string;
  duracion_min: number;
  resumen: string;
  completada: boolean;
}

interface EscuelaMid {
  id: number;
  slug: string;
  nombre: string;
  descripcion: string;
  cursos: CursoMid[];
}

interface ProgresoMid {
  modulos: { id_modulo: number; porcentaje: number }[];
}

interface ClaseMid {
  id: number;
  id_curso: number;
  numero: number;
  titulo: string;
  tipo: string;
  duracion_min: number;
  resumen: string;
  url_video: string;
  contenido: string;
  id_siguiente_clase: number;
}

// ------------------------------------------------------------
// Traducción MID → pantalla
// ------------------------------------------------------------

const NIVELES: Record<string, NivelCurso> = { basico: 'Básico', intermedio: 'Intermedio', avanzado: 'Avanzado' };
const FORMATOS: Record<string, FormatoCurso> = { video: 'Video', articulo: 'Artículo', quiz: 'Quiz' };
const TIPOS: Record<string, TipoLeccion> = {
  video: 'Video',
  lectura: 'Lectura',
  video_lectura: 'Video + Lectura',
  quiz: 'Quiz',
};

/** Al revés: 'Básico' → 'basico', para mandarle al MID el código de la base. */
const codigoDe = (tabla: Record<string, string>, texto: string) =>
  Object.keys(tabla).find((codigo) => tabla[codigo] === texto) ?? '';

/** Lo que el admin llena en el formulario de un curso. */
export interface InstructorAdmin { Id: number; Nombre: string }
export interface LeccionAdmin {
  id: number;
  titulo: string;
  tipo: 'video' | 'lectura' | 'video_lectura' | 'quiz';
  resumen: string;
  cuerpo: string;
  url_video: string;
  minutos: number;
  orden: number;
  activo: boolean;
}
export interface DetalleAdmin {
  id: number;
  tipo: 'aprendizaje' | 'requisito';
  texto: string;
  orden: number;
  activo: boolean;
}

export interface DatosCurso {
  contenido: string;
  portada: string;
  idInstructor: number;
  certificado: boolean;
  notaMinima: number;
  idEscuela: number;
  titulo: string;
  descripcion: string;
  categoria: string;
  nivel: NivelCurso;
  formato: FormatoCurso;
  duracion: string;
}

/** "Mariana Escobar Uribe" → "ME" */
function iniciales(nombre: string): string {
  return nombre
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((parte) => parte[0].toUpperCase())
    .join('');
}

/** "2026-11-25" → "noviembre de 2026" */
function mesYAnio(fecha: string | undefined): string {
  if (!fecha) return '';
  const [anio, mes] = fecha.split('-').map(Number);
  return new Date(anio, mes - 1, 1).toLocaleDateString('es-CO', { month: 'long', year: 'numeric' });
}

function aLeccion(leccion: LeccionMid): Leccion {
  return {
    id: leccion.id,
    titulo: leccion.titulo,
    tipo: TIPOS[leccion.tipo] ?? 'Video',
    duracionMin: leccion.duracion_min,
    resumen: leccion.resumen,
    completada: leccion.completada,
  };
}

/**
 * Foto de cada curso por slug (CC0, `public/assets/img/educacion/`, créditos en
 * `assets/img/CREDITOS.md`). La base ya guarda estas rutas (migración
 * `10_imagenes_cursos.sql`); el mapa cubre una base sin esa migración. Un curso
 * nuevo puede usar una imagen de assets o una URL HTTP o HTTPS.
 */
const FOTOS: Record<string, string> = {
  'introduccion-finanzas-personales': 'introduccion',
  'creditos-y-deudas': 'creditos-deudas',
  'presupuesto-50-30-20': 'presupuesto',
  'tarjetas-responsable': 'tarjeta-credito',
  'historial-desde-cero': 'puntaje-credito',
  'salir-de-deudas': 'deudas',
  'inversiones-avanzadas': 'inversiones-avanzadas',
  'ahorro-e-inversion': 'ahorro-inversion',
  'intro-bolsa': 'bolsa',
  'intro-criptomonedas': 'criptomonedas',
  'gestion-portafolio': 'portafolio',
};

export function portadaValida(ruta: string): boolean {
  if (/^\/?assets\/(?:[\w-]+\/)*[\w.-]+\.(?:webp|png|jpe?g|svg|gif|avif)$/i.test(ruta)) return true;
  if (!/^https?:\/\/[^/\s]/i.test(ruta) || /[\s\\]/.test(ruta)) return false;
  return URL.canParse(ruta);
}

function imagenDelCurso(curso: CursoMid): string {
  const foto = FOTOS[curso.slug];

  // Las rutas vienen como "/assets/..."; sin la barra funcionan también en GitHub Pages
  const ruta = (curso.imagen ?? '').replace(/^\//, '');
  if (portadaValida(curso.imagen ?? '')) return ruta;
  return foto ? `assets/img/educacion/${foto}.webp` : '';
}

function aCurso(curso: CursoMid): Curso {
  const instructor =
    typeof curso.instructor === 'string'
      ? { nombre: curso.instructor, cargo: '', iniciales: iniciales(curso.instructor) }
      : curso.instructor;

  return {
    id: curso.id,
    slug: curso.slug,
    titulo: curso.titulo,
    contenido: curso.contenido,
    portadaEditada: curso.imagen,
    idInstructor: curso.id_instructor,
    imagen: imagenDelCurso(curso),
    categoria: curso.categoria,
    nivel: NIVELES[curso.nivel] ?? 'Básico',
    formato: FORMATOS[curso.formato] ?? 'Video',
    duracion: curso.duracion,
    resumenLecciones: curso.resumen_lecciones,
    certificado: curso.certificado,
    notaMinima: curso.nota_minima ?? 70,
    descripcion: curso.descripcion,
    progreso: curso.progreso ?? 0,
    instructor,
    actualizado: mesYAnio(curso.actualizado),
    aprenderas: curso.aprenderas ?? [],
    requisitos: curso.requisitos ?? [],
    lecciones: (curso.lecciones ?? []).map(aLeccion),
  };
}

/**
 * Educación: catálogo, detalle de curso, clases, avance y certificado.
 * Todo sale del MID; el avance se guarda con el id del usuario de la sesión.
 */
@Injectable({
  providedIn: 'root',
})
export class EducacionService {
  private http = inject(HttpClient);
  private authService = inject(AuthService);

  // Signals: las pantallas se actualizan cuando responde el MID (la app no usa zone.js)
  private readonly catalogo = signal<EscuelaCursos[]>([]);
  private usuarioAvance?: number;
  private consultaAvance?: Subscription;
  private readonly avanceCargado = signal<ReadonlyMap<number, number> | null>(null);

  readonly avance = this.avanceCargado.asReadonly();
  readonly cargandoAvance = signal(false);
  readonly errorAvance = signal('');
  readonly cargando = signal(false);
  readonly error = signal('');

  readonly escuelas = computed(() => {
    const avance = this.avance();
    const catalogo = this.catalogo();
    if (!avance) return catalogo;

    return catalogo.map((escuela) => ({
      ...escuela,
      cursos: escuela.cursos.map((curso) => ({ ...curso, progreso: avance.get(curso.id) ?? 0 })),
    }));
  });

  private get idUsuario(): number | undefined {
    return this.authService.obtenerUsuario()?.id;
  }

  // ---------- Catálogo ----------

  /** Trae escuelas y cursos; con sesión, también el % de avance de cada curso. */
  cargarCatalogo(): void {
    this.cargando.set(true);
    this.error.set('');

    this.http.get<EscuelaMid[]>(`${API_URL}/cursos`).subscribe({
      next: (escuelas) => {
        this.catalogo.set(
          escuelas.map((escuela) => ({
            id: escuela.id,
            slug: escuela.slug,
            nombre: escuela.nombre,
            descripcion: escuela.descripcion,
            cursos: escuela.cursos.map(aCurso),
          }))
        );
        this.cargando.set(false);
      },
      error: (error) => {
        this.error.set(mensajeDeError(error));
        this.cargando.set(false);
      },
    });
    this.cargarAvance();
  }

  /** Comparte la consulta entre el panel y el catálogo. */
  cargarAvance(): void {
    const id = this.idUsuario;
    if (this.usuarioAvance !== id) {
      this.consultaAvance?.unsubscribe();
      this.usuarioAvance = id;
      this.avanceCargado.set(null);
      this.cargandoAvance.set(false);
      this.errorAvance.set('');
    }
    if (!id || this.cargandoAvance()) return;

    this.cargandoAvance.set(true);
    this.errorAvance.set('');
    this.consultaAvance = this.http.get<ProgresoMid>(`${API_URL}/progreso-educativo/${id}`).subscribe({
      next: (progreso) => {
        this.avanceCargado.set(new Map(progreso.modulos.map((m) => [m.id_modulo, m.porcentaje])));
        this.cargandoAvance.set(false);
      },
      error: (error) => {
        this.errorAvance.set(mensajeDeError(error));
        this.cargandoAvance.set(false);
      },
    });
  }

  todosLosCursos(): Curso[] {
    return this.escuelas().flatMap((escuela) => escuela.cursos);
  }

  buscarPorSlug(slug: string): Curso | undefined {
    return this.todosLosCursos().find((curso) => curso.slug === slug);
  }

  escuelaDeCurso(cursoId: number): EscuelaCursos | undefined {
    return this.escuelas().find((escuela) => escuela.cursos.some((curso) => curso.id === cursoId));
  }

  /** Curso que el usuario dejó a medias (el más avanzado), para la banda de "continuar". */
  cursoEnProgreso(): Curso | undefined {
    return this.todosLosCursos()
      .filter((curso) => curso.progreso > 0 && curso.progreso < 100)
      .sort((a, b) => b.progreso - a.progreso)[0];
  }

  // ---------- Curso y clases ----------

  /** Detalle con lecciones; con sesión marca las que el usuario ya completó. */
  cargarCurso(id: number): Observable<Curso> {
    const usuario = this.idUsuario ? `?usuario=${this.idUsuario}` : '';
    return this.http.get<CursoMid>(`${API_URL}/cursos/${id}${usuario}`).pipe(map(aCurso));
  }

  obtenerClase(id: number): Observable<Clase> {
    return this.http.get<ClaseMid>(`${API_URL}/clase/${id}`).pipe(
      map((clase) => ({
        id: clase.id,
        idCurso: clase.id_curso,
        numero: clase.numero,
        titulo: clase.titulo,
        tipo: TIPOS[clase.tipo] ?? 'Video',
        duracionMin: clase.duracion_min,
        resumen: clase.resumen,
        urlVideo: clase.url_video,
        contenido: clase.contenido,
        idSiguiente: clase.id_siguiente_clase,
      }))
    );
  }

  /** Marca la clase como vista; el MID recalcula el % del curso. */
  completarLeccion(leccionId: number): Observable<AvanceCurso> {
    return this.http
      .post<{ id_curso: number; lecciones_completadas: number; lecciones_totales: number; porcentaje: number }>(
        `${API_URL}/clase/${leccionId}/completar`,
        { id_usuario: this.idUsuario }
      )
      .pipe(
        map((avance) => ({
          idCurso: avance.id_curso,
          leccionesCompletadas: avance.lecciones_completadas,
          leccionesTotales: avance.lecciones_totales,
          porcentaje: avance.porcentaje,
        }))
      );
  }

  /** Deja todas las clases del curso sin ver y el % en 0. */
  reiniciarCurso(cursoId: number): Observable<unknown> {
    return this.http.post(`${API_URL}/cursos/${cursoId}/reiniciar`, { id_usuario: this.idUsuario });
  }

  /** El MID solo lo entrega si el curso da certificado y va al 100%. */
  emitirCertificado(cursoId: number): Observable<Certificado> {
    return this.http
      .post<{ codigo: string; estudiante: string; curso: string; duracion: string; fecha_emision: string }>(
        `${API_URL}/certificado`,
        { id_usuario: this.idUsuario, id_modulo: cursoId }
      )
      .pipe(
        map((certificado) => ({
          codigo: certificado.codigo,
          estudiante: certificado.estudiante,
          curso: certificado.curso,
          duracion: certificado.duracion,
          fechaEmision: certificado.fecha_emision,
        }))
      );
  }

  // ---------- Ayudas para las pantallas ----------

  /** Primera lección sin completar; si están todas, la última. */
  siguienteLeccion(curso: Curso): Leccion | undefined {
    return curso.lecciones.find((leccion) => !leccion.completada) ?? curso.lecciones[curso.lecciones.length - 1];
  }

  minutosRestantes(curso: Curso): number {
    return curso.lecciones
      .filter((leccion) => !leccion.completada)
      .reduce((total, leccion) => total + leccion.duracionMin, 0);
  }

  // ---------- Administración de cursos (solo admin) ----------

  instructoresActivos() {
    return this.http.get<InstructorAdmin[]>(`${API_URL}/admin/instructores`);
  }

  leccionesAdmin(curso: number) {
    return this.http.get<LeccionAdmin[]>(`${API_URL}/admin/cursos/${curso}/lecciones`);
  }

  guardarLeccion(curso: number, datos: LeccionAdmin) {
    if (datos.id) return this.http.put(`${API_URL}/admin/lecciones/${datos.id}`, datos);
    return this.http.post(`${API_URL}/admin/cursos/${curso}/lecciones`, datos);
  }

  retirarLeccion(id: number) {
    return this.http.delete(`${API_URL}/admin/lecciones/${id}`);
  }

  detallesAdmin(curso: number) {
    return this.http.get<DetalleAdmin[]>(`${API_URL}/admin/cursos/${curso}/detalles`);
  }

  guardarDetalle(curso: number, datos: DetalleAdmin) {
    if (datos.id) return this.http.put(`${API_URL}/admin/detalles-curso/${datos.id}`, datos);
    return this.http.post(`${API_URL}/admin/cursos/${curso}/detalles`, datos);
  }

  retirarDetalle(id: number) {
    return this.http.delete(`${API_URL}/admin/detalles-curso/${id}`);
  }

  /** Crea el curso, o lo edita si llega el id. Si el MID lo guarda, se recarga el catálogo. */
  guardarCurso(datos: DatosCurso, id?: number): Observable<{ id: number }> {
    const cuerpo = {
      id_escuela: datos.idEscuela,
      id_instructor: datos.idInstructor,
      contenido: datos.contenido.trim(),
      url_thumbnail: datos.portada.trim(),
      otorga_certificado: datos.certificado,
      nota_minima: datos.notaMinima,
      titulo: datos.titulo.trim(),
      descripcion: datos.descripcion.trim(),
      categoria: datos.categoria,
      nivel: codigoDe(NIVELES, datos.nivel),
      formato: codigoDe(FORMATOS, datos.formato),
      duracion: datos.duracion.trim(),
    };

    const peticion = id
      ? this.http.put<{ id: number }>(`${API_URL}/admin/cursos/${id}`, cuerpo)
      : this.http.post<{ id: number }>(`${API_URL}/admin/cursos`, cuerpo);

    return peticion.pipe(tap(() => this.cargarCatalogo()));
  }

  /** Quita el curso del catálogo. El MID no lo borra: lo deja inactivo. */
  retirarCurso(id: number): Observable<unknown> {
    return this.http.delete(`${API_URL}/admin/cursos/${id}`).pipe(tap(() => this.cargarCatalogo()));
  }

  /** Cursos retirados del catálogo, para poder reactivarlos. */
  cursosRetirados() {
    return this.http.get<any[]>(`${API_URL}/admin/cursos/retirados`).pipe(
      map((lista: any[]) => (lista ?? []).map((c: any) => ({ id: c.id, nombre: c.titulo, detalle: [c.categoria, c.formato].filter(Boolean).join(' · ') })))
    );
  }

  reactivarCurso(id: number): Observable<unknown> {
    return this.http.put(`${API_URL}/admin/cursos/${id}/reactivar`, {}).pipe(tap(() => this.cargarCatalogo()));
  }

  // ---------- Escuelas e instructores (solo admin) ----------

  /** Todas las escuelas, también las retiradas, con cuántos cursos activos tiene cada una. */
  escuelasAdmin() {
    return this.http.get<EscuelaAdmin[]>(`${API_URL}/admin/escuelas`);
  }

  /** Crea la escuela o la edita si trae id. Recarga el catálogo para que se vea el cambio. */
  guardarEscuela(datos: EscuelaAdmin) {
    const peticion = datos.id
      ? this.http.put<{ id: number; slug: string }>(`${API_URL}/admin/escuelas/${datos.id}`, datos)
      : this.http.post<{ id: number; slug: string }>(`${API_URL}/admin/escuelas`, datos);
    return peticion.pipe(tap(() => this.cargarCatalogo()));
  }

  /** El MID la deja inactiva; responde 409 si aún tiene cursos activos. */
  retirarEscuela(id: number) {
    return this.http.delete(`${API_URL}/admin/escuelas/${id}`).pipe(tap(() => this.cargarCatalogo()));
  }

  /** Todos los instructores, también los retirados (el formulario de cursos usa solo los activos). */
  instructoresAdmin() {
    return this.http.get<InstructorCompleto[]>(`${API_URL}/admin/instructores`, { params: { todos: 'true' } });
  }

  guardarInstructor(datos: InstructorCompleto) {
    if (datos.id) return this.http.put<{ id: number }>(`${API_URL}/admin/instructores/${datos.id}`, datos);
    return this.http.post<{ id: number }>(`${API_URL}/admin/instructores`, datos);
  }

  retirarInstructor(id: number) {
    return this.http.delete(`${API_URL}/admin/instructores/${id}`);
  }

  // ---------- Cuestionarios de las clases tipo quiz ----------

  /** Preguntas de la clase sin la respuesta correcta. */
  obtenerQuiz(leccionId: number) {
    return this.http.get<QuizClase>(`${API_URL}/clase/${leccionId}/quiz`);
  }

  /** El MID califica con el usuario de la sesión; si aprueba, marca la clase como vista. */
  responderQuiz(leccionId: number, respuestas: { id_pregunta: number; id_opcion: number }[]) {
    return this.http.post<ResultadoQuiz>(`${API_URL}/clase/${leccionId}/quiz/responder`, { respuestas });
  }

  preguntasAdmin(leccionId: number) {
    return this.http.get<PreguntaAdmin[]>(`${API_URL}/admin/lecciones/${leccionId}/preguntas`);
  }

  /** La pregunta viaja con sus opciones; el MID exige exactamente una correcta. */
  guardarPregunta(leccionId: number, datos: PreguntaAdmin) {
    if (datos.id) return this.http.put<{ id: number }>(`${API_URL}/admin/preguntas/${datos.id}`, datos);
    return this.http.post<{ id: number }>(`${API_URL}/admin/lecciones/${leccionId}/preguntas`, datos);
  }

  retirarPregunta(id: number) {
    return this.http.delete(`${API_URL}/admin/preguntas/${id}`);
  }

  // ---------- Textos de la página (solo admin) ----------

  textosAdmin() {
    return this.http.get<TextoAdmin[]>(`${API_URL}/admin/textos/educacion`);
  }

  /** Solo cambia el valor; las claves las define la base. */
  guardarTexto(clave: string, valor: string) {
    return this.http.put(`${API_URL}/admin/textos/educacion/${encodeURIComponent(clave)}`, { valor });
  }
}

export interface EscuelaAdmin {
  id: number;
  nombre: string;
  descripcion: string;
  slug: string;
  orden: number;
  activo: boolean;
  cursos_activos?: number;
}

export interface InstructorCompleto {
  id: number;
  nombre: string;
  cargo: string;
  iniciales: string;
  activo: boolean;
}

export interface OpcionAdmin {
  id: number;
  texto: string;
  es_correcta: boolean;
  orden: number;
  activo: boolean;
}

export interface PreguntaAdmin {
  id: number;
  enunciado: string;
  explicacion: string;
  orden: number;
  activo: boolean;
  opciones: OpcionAdmin[];
}

export interface QuizClase {
  id_leccion: number;
  porcentaje_aprobacion: number;
  preguntas: { id: number; enunciado: string; opciones: { id: number; texto: string }[] }[];
}

export interface ResultadoQuiz {
  aciertos: number;
  total: number;
  porcentaje: number;
  aprobado: boolean;
  /** Por pregunta: qué se eligió y cuál era la correcta (el MID la revela al calificar). */
  detalle?: { id_pregunta: number; id_opcion_elegida: number; id_opcion_correcta: number; acerto: boolean; explicacion?: string }[];
}

export interface TextoAdmin {
  clave: string;
  valor: string;
  descripcion: string;
  fecha_modificacion: string;
}
