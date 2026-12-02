import { TextoRotaComponent } from '../../../shared/fancy/texto-rota';
import { Component, OnInit, computed, effect, inject, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Curso, EscuelaCursos, OpcionFiltro } from './educacion.model';
import { EducacionService } from '../../../services/educacion';
import { TextosEducacionService } from '../../../services/textos-educacion';
import { AuthService } from '../../../services/auth';
import { BandaSeccionComponent } from '../../../shared/components/banda-seccion/banda-seccion';
import { IconComponent } from '../../../shared/components/icon/icon';
import { MedidorComponent } from '../../../shared/graficas/medidor';
import { TarjetaFocoDirective } from '../../../shared/directivas/tarjeta-foco';
import { EsqueletoComponent } from '../../../shared/components/ui/esqueleto/esqueleto';
import { EstadoVacioComponent } from '../../../shared/components/estado-vacio/estado-vacio';
import { BotonComponent } from '../../../shared/components/ui/boton/boton';

/** Tarjetas de «Mis cursos» antes de «Ver todos». */
const MIS_CURSOS_INICIALES = 6;

@Component({
  selector: 'app-educacion',
  standalone: true,
  imports: [TextoRotaComponent, EsqueletoComponent, FormsModule, RouterLink, BandaSeccionComponent, IconComponent, MedidorComponent, TarjetaFocoDirective, EstadoVacioComponent, BotonComponent],
  templateUrl: './educacion.html',
  styleUrls: ['./educacion.css'],
})
export class EducacionComponent implements OnInit {
  private educacionService = inject(EducacionService);
  private route = inject(ActivatedRoute);
  /** Textos del encabezado que el admin puede cambiar (con respaldo si el MID no responde). */
  readonly textos = inject(TextosEducacionService);
  readonly palabrasRotan = computed(() => this.textos.lineas('educacion.banda.palabras'));

  readonly cargando = this.educacionService.cargando;
  readonly error = this.educacionService.error;
  readonly conSesion = !!inject(AuthService).obtenerUsuario()?.id;
  readonly cargandoAvance = this.educacionService.cargandoAvance;
  readonly errorAvance = this.educacionService.errorAvance;

  /** Curso a medias con sus lecciones (el catálogo solo trae el %). */
  readonly cursoEnProgreso = signal<Curso | null>(null);

  /** Si se llega con ?escuela=... (ej. desde la campana de Finanzas), se preselecciona ese filtro */
  ngOnInit(): void {
    const escuela = this.route.snapshot.queryParamMap.get('escuela');
    if (escuela) {
      this.escuelaActiva.set(escuela);
    }
    this.textos.cargar();
    this.cargar();
  }

  /** Pide el catálogo al MID; el % de avance llega aparte y luego se busca el curso a medias. */
  cargar(): void {
    this.educacionService.cargarCatalogo();
  }

  recargarAvance(): void {
    this.educacionService.cargarAvance();
  }

  constructor() {
    effect((alLimpiar) => {
      const curso = this.educacionService.cursoEnProgreso();
      this.cursoEnProgreso.set(null);
      if (!curso) return;

      // El catálogo trae el porcentaje; el detalle indica qué clases faltan.
      const consulta = untracked(() =>
        this.educacionService.cargarCurso(curso.id).subscribe({
          next: (detalle) => this.cursoEnProgreso.set({ ...detalle, progreso: curso.progreso }),
          error: () => this.cursoEnProgreso.set(null),
        }),
      );
      alLimpiar(() => consulta.unsubscribe());
    });
  }

  // ---------------------------------------------------------------------
  // FILTROS
  // ---------------------------------------------------------------------

  readonly niveles: OpcionFiltro[] = [
    { id: 'basico', etiqueta: 'Básico' },
    { id: 'intermedio', etiqueta: 'Intermedio' },
    { id: 'avanzado', etiqueta: 'Avanzado' },
  ];

  readonly formatos: OpcionFiltro[] = [
    { id: 'video', etiqueta: 'Video' },
    { id: 'articulo', etiqueta: 'Artículo' },
    { id: 'quiz', etiqueta: 'Quiz' },
  ];

  readonly terminoBusqueda = signal('');
  /** Slug de la escuela, ej: "inversion" */
  readonly escuelaActiva = signal<string | null>(null);
  readonly nivelActivo = signal<string | null>(null);
  readonly formatoActivo = signal<string | null>(null);

  alternarEscuela(id: string): void {
    this.escuelaActiva.set(this.escuelaActiva() === id ? null : id);
  }

  alternarNivel(id: string): void {
    this.nivelActivo.set(this.nivelActivo() === id ? null : id);
  }

  alternarFormato(id: string): void {
    this.formatoActivo.set(this.formatoActivo() === id ? null : id);
  }

  limpiarFiltros(): void {
    this.terminoBusqueda.set('');
    this.escuelaActiva.set(null);
    this.nivelActivo.set(null);
    this.formatoActivo.set(null);
  }

  readonly hayFiltros = computed(
    () =>
      this.terminoBusqueda().trim() !== '' ||
      this.escuelaActiva() !== null ||
      this.nivelActivo() !== null ||
      this.formatoActivo() !== null
  );

  readonly escuelas = this.educacionService.escuelas;

  /** Escuelas ya filtradas por búsqueda/escuela/nivel/formato, listas para pintar. */
  readonly escuelasFiltradas = computed<EscuelaCursos[]>(() => {
    const termino = this.terminoBusqueda().trim().toLowerCase();
    const escuelaId = this.escuelaActiva();
    const nivel = this.niveles.find((n) => n.id === this.nivelActivo())?.etiqueta;
    const formato = this.formatos.find((f) => f.id === this.formatoActivo())?.etiqueta;

    return this.educacionService
      .escuelas()
      .filter((escuela) => !escuelaId || escuela.slug === escuelaId)
      .map((escuela) => ({
        ...escuela,
        cursos: escuela.cursos.filter((curso) => {
          const coincideTexto =
            !termino ||
            curso.titulo.toLowerCase().includes(termino) ||
            curso.descripcion.toLowerCase().includes(termino) ||
            curso.instructor.nombre.toLowerCase().includes(termino);

          return (
            coincideTexto &&
            (!nivel || curso.nivel === nivel) &&
            (!formato || curso.formato === formato)
          );
        }),
      }))
      .filter((escuela) => escuela.cursos.length > 0);
  });

  readonly totalResultados = computed(() =>
    this.escuelasFiltradas().reduce((total, e) => total + e.cursos.length, 0)
  );

  readonly siguienteLeccion = computed(() => {
    const curso = this.cursoEnProgreso();
    const leccion = curso && this.educacionService.siguienteLeccion(curso);
    return leccion && !leccion.completada ? leccion : null;
  });

  readonly cursoImagenPrioritaria = computed(() => {
    if (this.cursoEnProgreso()?.imagen && this.siguienteLeccion()) return undefined;
    return this.escuelasFiltradas().flatMap((escuela) => escuela.cursos).find((curso) => curso.imagen)?.id;
  });

  // ---------------------------------------------------------------------
  // AVANCE (cifras de la banda y horizonte)
  // ---------------------------------------------------------------------

  private readonly todosLosCursos = computed(() => this.escuelas().flatMap((e) => e.cursos));
  /** Solo los cursos que ya empezó (avance mayor a 0 %): en curso o terminados. */
  readonly misCursos = computed(() => {
    const avance = this.educacionService.avance();
    return avance ? this.todosLosCursos().filter((curso) => avance.has(curso.id) && curso.progreso > 0) : [];
  });
  /** En curso primero (el más avanzado arriba) y al final los terminados. */
  readonly misCursosOrdenados = computed(() => {
    const grupo = (c: Curso) => (c.progreso >= 100 ? 1 : 0);
    return [...this.misCursos()].sort((a, b) => grupo(a) - grupo(b) || b.progreso - a.progreso);
  });
  readonly verTodosMisCursos = signal(false);
  readonly misCursosVisibles = computed(() =>
    this.verTodosMisCursos() ? this.misCursosOrdenados() : this.misCursosOrdenados().slice(0, MIS_CURSOS_INICIALES),
  );
  readonly resumenMisCursos = computed(() => {
    const lista = this.misCursos();
    return {
      enCurso: lista.filter((c) => c.progreso < 100).length,
      terminados: lista.filter((c) => c.progreso >= 100).length,
    };
  });
  readonly totalCursos = computed(() => this.todosLosCursos().length);
  readonly cursosTerminados = computed(() => this.todosLosCursos().filter((c) => c.progreso >= 100).length);
  readonly cursosEmpezados = computed(() => this.todosLosCursos().filter((c) => c.progreso > 0 && c.progreso < 100).length);

  /** El avance de cada curso empezado, de menor a mayor: el horizonte de la banda.
   *  Si aún no hay avance, la banda dibuja el horizonte del logo. */
  readonly horizonteAvance = computed(() => {
    const avances = this.todosLosCursos().map((c) => c.progreso).filter((p) => p > 0).sort((a, b) => a - b);
    return avances.length >= 2 ? [0, ...avances] : null;
  });

  leccionesHechas(curso: Curso): number {
    return curso.lecciones.filter((l) => l.completada).length;
  }

  minutosRestantes(curso: Curso): number {
    return this.educacionService.minutosRestantes(curso);
  }

}
