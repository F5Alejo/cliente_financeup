import {
  afterNextRender,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { AuthService } from '../../services/auth';
import { AlianzasService } from '../../services/alianzas';
import { EducacionService } from '../../services/educacion';
import { IconComponent } from '../../shared/components/icon/icon';
import { LogoComponent } from '../../shared/components/logo/logo';
import { MonedaPipe } from '../../pipes/moneda.pipe';
import { MedidorComponent } from '../../shared/graficas/medidor';
import { MovimientoService } from '../../shared/movimiento/movimiento.service';
import { CambioScrollComponent } from '../../shared/fancy/cambio-scroll';
import { CintaComponent } from '../../shared/fancy/cinta';
import { CorteVerticalComponent } from '../../shared/fancy/corte-vertical';
import { FlotarDirective } from '../../shared/fancy/flotar.directive';
import { LetrasCambioComponent } from '../../shared/fancy/letras-cambio';
import { LineaElasticaComponent } from '../../shared/fancy/linea-elastica';
import { MedioEntreTextoComponent } from '../../shared/fancy/medio-entre-texto';
import { ParallaxPunteroDirective } from '../../shared/fancy/parallax-puntero.directive';
import { PesoLetraComponent } from '../../shared/fancy/peso-letra';
import { ResaltadorDirective } from '../../shared/fancy/resaltador.directive';
import { TarjetasApiladasComponent } from '../../shared/fancy/tarjetas-apiladas';
import { TextoEnRutaComponent } from '../../shared/fancy/texto-en-ruta';
import { TextoProximidadComponent } from '../../shared/fancy/texto-proximidad';

interface Movimiento {
  concepto: string;
  categoria: string;
  valor: number;
  tipo: 'ingreso' | 'gasto';
}

interface Meta {
  nombre: string;
  actual: number;
  objetivo: number;
}

interface PasoPqr {
  texto: string;
  fecha: string;
  hecho: boolean;
}

interface PasoInicio {
  titulo: string;
  texto: string;
  alto: number;
}

@Component({
  selector: 'app-home',
  imports: [
    RouterLink,
    IconComponent,
    LogoComponent,
    MonedaPipe,
    MedidorComponent,
    CambioScrollComponent,
    CintaComponent,
    CorteVerticalComponent,
    FlotarDirective,
    LetrasCambioComponent,
    LineaElasticaComponent,
    MedioEntreTextoComponent,
    ParallaxPunteroDirective,
    PesoLetraComponent,
    ResaltadorDirective,
    TarjetasApiladasComponent,
    TextoEnRutaComponent,
    TextoProximidadComponent,
  ],
  templateUrl: './home.html',
  styleUrl: './home.css',
})
export class HomeComponent {
  private readonly raiz = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly movimiento = inject(MovimientoService);
  private animaciones?: gsap.MatchMedia;
  private dibujada = false;
  private readonly destruir = inject(DestroyRef);

  /** La pausa es global (MovimientoService); este botón y el del pie la comparten. */
  readonly movimientoPausado = this.movimiento.pausado;
  /** Con el pie a la vista, el botón flotante se esconde para no tapar el del pie. */
  readonly enPie = signal(false);
  /** Frase del manifiesto en partes; las marcadas llevan el trazo del resaltador. */
  readonly manifiesto: { texto: string; marca?: boolean }[] = [
    { texto: 'Entender' },
    { texto: 'tu dinero', marca: true },
    { texto: 'empieza' },
    { texto: 'por' },
    { texto: 'mirar' },
    { texto: 'lo que haces', marca: true },
    { texto: 'con' },
    { texto: 'él.' },
  ];

  constructor(
    private router: Router,
    private authService: AuthService,
  ) {
    afterNextRender(() => {
      this.dibujada = true;
      this.aplicarPausa(true);
      this.vigilarPie();
    });
    // La pausa puede cambiar desde aquí o desde el pie.
    effect(() => {
      this.movimiento.pausado();
      if (this.dibujada) untracked(() => this.aplicarPausa());
    });
    this.destruir.onDestroy(() => this.animaciones?.revert());
    if (this.educacion.escuelas().length === 0) this.educacion.cargarCatalogo();
    if (this.alianzas.ofertas().length === 0) this.alianzas.cargarOfertas();
  }

  /** Alturas (en %) de las barras del símbolo del logo que suben en el hero. */
  barrasHero = [22, 34, 30, 48, 62, 56, 78, 100];

  /** Horizonte de barras ascendentes al pie del hero (el motivo del logo, repetido). */
  horizonte = Array.from({ length: 48 }, (_, i) =>
    Math.round(8 + (i / 47) * 82 + Math.sin(i * 1.7) * 7),
  );

  // Vistas previas de cada módulo: los mismos datos de ejemplo que trae la app.
  movimientos: Movimiento[] = [
    { concepto: 'Salario', categoria: 'Salario', valor: 3000000, tipo: 'ingreso' },
    { concepto: 'Arriendo', categoria: 'Vivienda', valor: 1200000, tipo: 'gasto' },
    { concepto: 'Mercado', categoria: 'Alimentación', valor: 450000, tipo: 'gasto' },
    { concepto: 'Freelance diseño', categoria: 'Otros ingresos', valor: 500000, tipo: 'ingreso' },
  ];

  metas: Meta[] = [
    { nombre: 'Vacaciones', actual: 1800000, objetivo: 2500000 },
    { nombre: 'Fondo de emergencia', actual: 800000, objetivo: 2000000 },
  ];

  // Cursos y productos reales del MID (GET /cursos y GET /ofertas): los tres primeros de cada uno.
  private readonly educacion = inject(EducacionService);
  private readonly alianzas = inject(AlianzasService);
  readonly cursos = computed(() => this.educacion.todosLosCursos().slice(0, 3));
  /** Portada que se abre entre las palabras del módulo de Educación. */
  readonly portadaCurso = computed(
    () => this.cursos().find((c) => c.imagen)?.imagen || 'assets/img/educacion/presupuesto.webp',
  );
  readonly productos = computed(() =>
    [...this.alianzas.ofertas()]
      .sort((a, b) => Number(b.destacada) - Number(a.destacada))
      .slice(0, 3),
  );
  readonly nombresAliados = computed(() => {
    const nombres = this.alianzas
      .ofertas()
      .map((oferta) => oferta.aliado?.trim())
      .filter(Boolean);
    return [...new Set(nombres)].slice(0, 10);
  });
  /** Cursos y categorías del catálogo del MID: lo que el admin cargue aparece solo. */
  readonly temasCinta = computed(() => {
    const cursos = this.educacion.todosLosCursos();
    const lista = [
      ...cursos.map((curso) => curso.categoria?.trim()),
      ...cursos.map((curso) => curso.titulo?.trim()),
    ].filter(Boolean) as string[];
    return [...new Set(lista)].slice(0, 12);
  });
  /** Mientras no llega ni un aliado ni un curso, la cinta muestra un esqueleto. */
  readonly cargandoCinta = computed(
    () =>
      (this.educacion.cargando() || this.alianzas.cargando()) &&
      !this.nombresAliados().length &&
      !this.temasCinta().length,
  );

  pasosPqr: PasoPqr[] = [
    { texto: 'Recibimos tu solicitud', fecha: '12 mar', hecho: true },
    { texto: 'Un asesor la está revisando', fecha: '13 mar', hecho: true },
    { texto: 'Te respondemos por aquí y por correo', fecha: 'Pendiente', hecho: false },
  ];

  /** Tres pasos para empezar: cada uno es una barra más alta, como el logo. */
  pasosInicio: PasoInicio[] = [
    {
      titulo: 'Crea tu cuenta',
      texto: 'Regístrate con tu correo. Es gratis y toma un par de minutos.',
      alto: 38,
    },
    {
      titulo: 'Anota tus movimientos',
      texto: 'Registra ingresos y gastos y mira en qué se va tu dinero.',
      alto: 66,
    },
    {
      titulo: 'Fija una meta y aprende',
      texto: 'Separa dinero para lo que quieres y toma un curso corto para lograrlo.',
      alto: 100,
    },
  ];

  get saldo(): number {
    return this.movimientos.reduce(
      (total, m) => total + (m.tipo === 'ingreso' ? m.valor : -m.valor),
      0,
    );
  }

  porcentaje(meta: Meta): number {
    return Math.round((meta.actual / meta.objetivo) * 100);
  }

  get autenticado(): boolean {
    return this.authService.estaAutenticado();
  }

  get textoBotonPrincipal(): string {
    return this.autenticado ? 'Ir a mis finanzas' : 'Crear mi cuenta';
  }

  /** Botón principal (hero y cierre): a finanzas con sesión, a registro sin ella. */
  onEmpezar(): void {
    this.router.navigate([this.autenticado ? '/finanzas' : '/register']);
  }

  alternarMovimiento(): void {
    this.movimiento.alternar();
  }

  private vigilarPie(): void {
    const fin = this.raiz.nativeElement.querySelector('.fin-inicio');
    if (!fin || typeof IntersectionObserver !== 'function') return;
    // Con el pie revelado el final de la home puede subir por encima de la ventana:
    // pasado el final también se está en el pie.
    const observador = new IntersectionObserver(([entrada]) =>
      this.enPie.set(entrada.isIntersecting || entrada.boundingClientRect.top < 0),
    );
    observador.observe(fin);
    this.destruir.onDestroy(() => observador.disconnect());
  }

  private aplicarPausa(revelarTitular = false): void {
    this.animaciones?.revert();
    this.animaciones = undefined;
    if (!this.movimiento.pausado()) this.animar(revelarTitular);
  }

  private animar(revelarTitular: boolean): void {
    const raiz = this.raiz.nativeElement;
    const buscar = gsap.utils.selector(raiz);
    gsap.registerPlugin(ScrollTrigger);
    this.animaciones = gsap.matchMedia();
    this.animaciones.add(
      '(prefers-reduced-motion: no-preference)',
      () => {
        // El contenido queda visible cuando se revierte el contexto.
        if (revelarTitular) {
          gsap.from(buscar('.hero-titulo .tp__palabra'), {
            opacity: 0,
            y: 10,
            duration: 0.35,
            stagger: 0.06,
            ease: 'power3.out',
          });
        }
        gsap.from(buscar('.barra'), {
          scaleY: 0,
          duration: 0.8,
          stagger: 0.06,
          ease: 'power3.out',
        });
        gsap.from(buscar('.flecha polyline'), { strokeDashoffset: 1, duration: 0.9, delay: 0.25 });
        gsap.to(buscar('.hero-brillo, .cierre-halo'), {
          scale: 1.18,
          duration: 6,
          ease: 'sine.inOut',
          yoyo: true,
          repeat: -1,
        });

        gsap.fromTo(
          buscar('.manifiesto-palabra'),
          { '--opacidad-manifiesto': '20%' },
          {
            '--opacidad-manifiesto': '100%',
            stagger: 0.09,
            ease: 'none',
            scrollTrigger: {
              trigger: buscar('.manifiesto-frase')[0],
              start: 'top 68%',
              end: 'bottom 42%',
              scrub: true,
            },
          },
        );

        // Cada vista previa se abre desde un recorte al entrar.
        for (const vista of buscar('.modulo .vista')) {
          gsap.fromTo(
            vista,
            { clipPath: 'inset(12% 12% 12% 12% round 24px)' },
            {
              clipPath: 'inset(-8% -8% -8% -8% round 24px)',
              ease: 'none',
              scrollTrigger: { trigger: vista, start: 'top 92%', end: 'top 50%', scrub: true },
            },
          );
        }

        gsap.from(buscar('.inicio-barra'), {
          scaleY: 0,
          stagger: 0.15,
          ease: 'none',
          scrollTrigger: {
            trigger: buscar('.inicio-pasos')[0],
            start: 'top 85%',
            end: 'center 55%',
            scrub: true,
          },
        });

        gsap.to(buscar('.progreso'), {
          scaleX: 1,
          ease: 'none',
          scrollTrigger: { trigger: raiz, start: 'top top', end: 'bottom bottom', scrub: true },
        });

        // El catálogo puede cambiar la altura después de que responde el MID.
        const observador = new ResizeObserver(() => ScrollTrigger.refresh());
        observador.observe(raiz);
        return () => observador.disconnect();
      },
      raiz,
    );
    // El titular solo se revela durante la carga inicial.
    revelarTitular = false;
  }
}
