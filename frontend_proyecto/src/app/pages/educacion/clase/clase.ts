import { DomSanitizer } from '@angular/platform-browser';
import { Component, OnDestroy, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Observable, Subscription, catchError, finalize, forkJoin, map, of, switchMap, tap } from 'rxjs';
import { Clase, Curso, Leccion } from '../educacion/educacion.model';
import { EducacionService, QuizClase, ResultadoQuiz } from '../../../services/educacion';
import { mensajeDeError } from '../../../services/api';
import { markdownASeguro } from '../../../shared/markdown-simple';
import { ToastService } from '../../../shared/services/toast';
import { BandaSeccionComponent } from '../../../shared/components/banda-seccion/banda-seccion';
import { BotonComponent } from '../../../shared/components/ui/boton/boton';
import { IconComponent } from '../../../shared/components/icon/icon';
import { MedidorComponent } from '../../../shared/graficas/medidor';
import { EsqueletoComponent } from '../../../shared/components/ui/esqueleto/esqueleto';

export function recursoVideo(texto: string) {
  if (!texto) return null;
  let url: URL;
  try {
    url = new URL(texto, document.baseURI);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  if (url.username || url.password) return null;
  if (/\.(mp4|webm)$/i.test(url.pathname)) return { archivo: url.href };
  if (url.protocol !== 'https:' || url.port) return null;

  const ruta = url.pathname.split('/');
  let id = '';
  if (url.hostname === 'youtu.be') id = ruta[1];
  if (['youtube.com', 'www.youtube.com', 'm.youtube.com'].includes(url.hostname)) {
    if (url.pathname === '/watch') id = url.searchParams.get('v') ?? '';
    if (ruta[1] === 'embed' || ruta[1] === 'shorts') id = ruta[2];
  }
  if (/^[a-zA-Z0-9_-]{11}$/.test(id)) {
    return { iframe: `https://www.youtube-nocookie.com/embed/${id}` };
  }
  if (url.hostname === 'vimeo.com' || url.hostname === 'www.vimeo.com') id = ruta[1];
  else if (url.hostname === 'player.vimeo.com' && ruta[1] === 'video') id = ruta[2];
  else return null;
  return /^\d+$/.test(id) ? { iframe: `https://player.vimeo.com/video/${id}` } : null;
}

@Component({
  selector: 'app-clase',
  standalone: true,
  imports: [EsqueletoComponent, RouterLink, BandaSeccionComponent, BotonComponent, IconComponent, MedidorComponent],
  templateUrl: './clase.html',
  styleUrl: './clase.css',
})
export class ClaseComponent implements OnDestroy {
  private readonly ruta = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly educacionService = inject(EducacionService);
  private readonly toastService = inject(ToastService);

  private cursoId = 0;
  private leccionId = 0;
  private peticionClase?: Subscription;

  // Signals: la pantalla cambia cuando responde el MID
  readonly curso = signal<Curso | null>(null); // temario con lo que ya vio el usuario
  readonly clase = signal<Clase | null>(null); // contenido de la clase abierta
  readonly errorCarga = signal('');
  readonly cargando = signal(false);
  readonly guardando = signal(false);

  private sanitizer = inject(DomSanitizer);
  readonly falloVideo = signal(false);
  readonly video = computed(() => (this.esVideo() || this.esVideoLectura()) && !this.falloVideo() ? recursoVideo(this.clase()?.urlVideo ?? '') : null);
  readonly iframe = computed(() => {
    const url = this.video()?.iframe;
    return url ? this.sanitizer.bypassSecurityTrustResourceUrl(url) : null;
  });
  readonly puedeCompletar = computed(() =>
    !this.esVideo() || !!this.video() || !!this.clase()?.contenido?.trim()
  );

  // Cuestionario: solo en clases tipo quiz que tengan preguntas activas
  private peticionQuiz?: Subscription;
  readonly quiz = signal<QuizClase | null>(null);
  readonly cargandoQuiz = signal(false);
  readonly errorQuiz = signal('');
  readonly enviandoQuiz = signal(false);
  readonly respuestas = signal<Record<number, number>>({});
  readonly resultado = signal<ResultadoQuiz | null>(null);
  readonly esQuiz = computed(() => this.clase()?.tipo === 'Quiz');
  readonly tieneQuiz = computed(() => (this.quiz()?.preguntas.length ?? 0) > 0);
  /** Mientras se sabe si hay preguntas, o si las hay, no se puede marcar como vista a mano. */
  readonly esperaQuiz = computed(() => this.esQuiz() && (this.cargandoQuiz() || this.tieneQuiz() || !!this.errorQuiz() && !this.quiz()));

  constructor() {
    this.ruta.paramMap.subscribe((params) => {
      this.cursoId = Number(params.get('cursoId'));
      this.leccionId = Number(params.get('leccionId'));
      this.cargar();
    });
  }

  ngOnDestroy(): void {
    this.peticionClase?.unsubscribe();
    this.peticionQuiz?.unsubscribe();
  }

  /** Pide la clase y el temario del curso al MID. */
  cargar(): void {
    this.peticionClase?.unsubscribe();
    this.errorCarga.set('');
    this.clase.set(null);
    this.falloVideo.set(false);
    this.peticionQuiz?.unsubscribe();
    this.quiz.set(null);
    this.errorQuiz.set('');
    this.cargandoQuiz.set(false);
    this.cargando.set(true);

    // Se muestran juntos el contenido y su progreso, aunque respondan en distinto orden.
    this.peticionClase = forkJoin({
      clase: this.educacionService.obtenerClase(this.leccionId),
      curso: this.educacionService.cargarCurso(this.cursoId),
    }).pipe(finalize(() => this.cargando.set(false))).subscribe({
      next: ({ clase, curso }) => {
        this.curso.set(curso);
        this.clase.set(clase);
        const leccion = this.leccion();
        if (!leccion) {
          this.errorCarga.set('La clase no aparece en el temario de este curso.');
          return;
        }
        if (this.esQuiz()) this.cargarQuiz();
      },
      error: (error) => this.errorCarga.set(mensajeDeError(error)),
    });
  }

  private recargarCurso(): Observable<Curso> {
    return this.educacionService.cargarCurso(this.cursoId).pipe(tap((curso) => this.curso.set(curso)));
  }

  /** La lección dentro del temario (de ahí sale si ya está vista). */
  readonly leccion = computed<Leccion | undefined>(() =>
    this.curso()?.lecciones.find((l) => l.id === this.clase()?.id)
  );

  readonly indice = computed(() => {
    const curso = this.curso();
    const leccion = this.leccion();
    return curso && leccion ? curso.lecciones.indexOf(leccion) : -1;
  });

  readonly anterior = computed<Leccion | undefined>(() => {
    const i = this.indice();
    return i > 0 ? this.curso()?.lecciones[i - 1] : undefined;
  });

  /** El MID dice cuál es la siguiente clase (0 si es la última). */
  readonly siguiente = computed<Leccion | undefined>(() =>
    this.curso()?.lecciones.find((l) => l.id === this.clase()?.idSiguiente)
  );

  readonly esVideo = computed(() => this.clase()?.tipo === 'Video');
  readonly esVideoLectura = computed(() => this.clase()?.tipo === 'Video + Lectura');
  readonly cuerpoHtml = computed(() => markdownASeguro(this.clase()?.contenido || this.clase()?.resumen));

  readonly leccionesHechas = computed(
    () => this.curso()?.lecciones.filter((l) => l.completada).length ?? 0
  );

  // ---------- Cuestionario ----------

  /** Trae las preguntas sin la respuesta correcta (la califica el MID). */
  cargarQuiz(): void {
    this.peticionQuiz?.unsubscribe();
    this.errorQuiz.set('');
    this.resultado.set(null);
    this.respuestas.set({});
    this.cargandoQuiz.set(true);
    this.peticionQuiz = this.educacionService.obtenerQuiz(this.leccionId)
      .pipe(finalize(() => this.cargandoQuiz.set(false)))
      .subscribe({
        next: (quiz) => this.quiz.set(quiz),
        error: (error) => this.errorQuiz.set(mensajeDeError(error)),
      });
  }

  elegir(idPregunta: number, idOpcion: number): void {
    this.respuestas.update((actuales) => ({ ...actuales, [idPregunta]: idOpcion }));
    this.errorQuiz.set('');
  }

  responderQuiz(): void {
    const quiz = this.quiz();
    if (!quiz || this.enviandoQuiz()) return;

    const elegidas = this.respuestas();
    const faltan = quiz.preguntas.filter((pregunta) => !elegidas[pregunta.id]).length;
    if (faltan) {
      this.errorQuiz.set(faltan === 1 ? 'Te falta responder 1 pregunta.' : `Te faltan ${faltan} preguntas por responder.`);
      return;
    }

    this.enviandoQuiz.set(true);
    this.errorQuiz.set('');
    const respuestas = quiz.preguntas.map((pregunta) => ({ id_pregunta: pregunta.id, id_opcion: elegidas[pregunta.id] }));
    this.educacionService.responderQuiz(this.leccionId, respuestas).pipe(
      tap((resultado) => {
        this.resultado.set(resultado);
        if (resultado.aprobado) {
          this.educacionService.cargarAvance();
          this.toastService.success(`Aprobaste: ${this.clase()?.titulo ?? 'cuestionario'}`);
        }
      }),
      switchMap((resultado) => (resultado.aprobado ? this.recargarCurso() : of(null))),
      finalize(() => this.enviandoQuiz.set(false))
    ).subscribe({
      error: (error) => this.errorQuiz.set(mensajeDeError(error)),
    });
  }

  /** Tras calificar: la opción correcta sale en verde y la elegida equivocada en rojo. */
  /** Explicación de la pregunta; solo existe después de calificar. */
  explicacionDe(idPregunta: number): string {
    return this.resultado()?.detalle?.find((d) => d.id_pregunta === idPregunta)?.explicacion ?? '';
  }

  estadoOpcion(idPregunta: number, idOpcion: number): 'correcta' | 'incorrecta' | '' {
    const fila = this.resultado()?.detalle?.find((d) => d.id_pregunta === idPregunta);
    if (!fila) return '';
    if (idOpcion === fila.id_opcion_correcta) return 'correcta';
    return idOpcion === fila.id_opcion_elegida ? 'incorrecta' : '';
  }

  /** Borra las respuestas para intentarlo otra vez. */
  reintentarQuiz(): void {
    this.resultado.set(null);
    this.respuestas.set({});
    this.errorQuiz.set('');
  }

  marcarComoVista(): void {
    this.marcarVista().subscribe();
  }

  // ---------- Progreso ----------

  /**
   * Guarda la clase como vista en el MID y vuelve a pedir el temario
   * (así el % y las marcas salen de la base). Devuelve false si falló.
   */
  private marcarVista(): Observable<boolean> {
    if (this.guardando()) return of(false);
    const leccion = this.leccion();
    if (!leccion || leccion.completada) return of(true);

    this.guardando.set(true);
    return this.educacionService.completarLeccion(leccion.id).pipe(
      tap(() => {
        this.educacionService.cargarAvance();
        this.toastService.success(`Clase completada: ${leccion.titulo}`);
      }),
      switchMap(() => this.recargarCurso()),
      map(() => true),
      catchError((error) => {
        this.toastService.error(mensajeDeError(error));
        return of(false);
      }),
      finalize(() => this.guardando.set(false))
    );
  }

  completarYSeguir(): void {
    this.marcarVista().subscribe((guardada) => {
      if (!guardada) return;

      const siguiente = this.siguiente();
      if (siguiente) {
        this.irA(siguiente);
        return;
      }

      this.terminarCurso();
    });
  }

  private terminarCurso(): void {
    const curso = this.curso();
    if (!curso) return;

    if (curso.certificado && curso.progreso === 100) {
      this.router.navigate(['/educacion/curso', curso.id, 'certificado']);
    } else if (curso.progreso === 100) {
      this.toastService.success('Terminaste el curso. Ya puedes tomar el siguiente.');
      this.volverAlCurso();
    } else {
      this.toastService.info('Te faltan clases por ver. Revisa el temario.');
      this.volverAlCurso();
    }
  }

  // ---------- Navegación ----------

  irA(leccion: Leccion): void {
    this.router.navigate(['/educacion/curso', this.cursoId, 'clase', leccion.id]);
  }

  volverAlCurso(): void {
    this.router.navigate(['/educacion/curso', this.cursoId]);
  }

  volverAlCatalogo(): void {
    this.router.navigate(['/educacion']);
  }
}
