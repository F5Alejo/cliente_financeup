import { CintaComponent } from '../../../shared/fancy/cinta';
import { ResaltadorDirective } from '../../../shared/fancy/resaltador.directive';
import { Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { BandaSeccionComponent } from '../../../shared/components/banda-seccion/banda-seccion';
import { IconComponent } from '../../../shared/components/icon/icon';
import { MonedaPipe } from '../../../pipes/moneda.pipe';
import { TarjetaFocoDirective } from '../../../shared/directivas/tarjeta-foco';
import { AuthService } from '../../../services/auth';
import { EsqueletoComponent } from '../../../shared/components/ui/esqueleto/esqueleto';
import { EstadoVacioComponent } from '../../../shared/components/estado-vacio/estado-vacio';
import { BotonComponent } from '../../../shared/components/ui/boton/boton';
import { MarcaAliadoComponent } from '../marca-aliado/marca-aliado';
import {
  AlianzasService,
  Beneficio,
  FamiliaProducto,
  Oferta,
  Perfil,
} from '../../../services/alianzas';

type FiltroFamilia = 'Todos' | FamiliaProducto;

@Component({
  selector: 'app-alianzas',
  standalone: true,
  imports: [CintaComponent, ResaltadorDirective, EsqueletoComponent, BandaSeccionComponent, IconComponent, MonedaPipe, TarjetaFocoDirective, EstadoVacioComponent, BotonComponent, MarcaAliadoComponent],
  templateUrl: './alianzas.html',
  styleUrl: './alianzas.css',
})
export class AlianzasComponent {
  private alianzasService = inject(AlianzasService);
  private router = inject(Router);
  private authService = inject(AuthService);

  // El catálogo viene del MID (GET /ofertas)
  readonly ofertas = this.alianzasService.ofertas;
  readonly cargando = this.alianzasService.cargando;
  readonly cargaInicial = computed(() => this.cargando() && !this.ofertas().length);
  readonly error = this.alianzasService.error;

  // Solicitudes que ya radicó el usuario (GET /solicitud-credito/usuario/:id)
  readonly misSolicitudes = this.alianzasService.misSolicitudes;
  readonly cargandoSolicitudes = this.alianzasService.cargandoSolicitudes;
  readonly errorSolicitudes = this.alianzasService.errorSolicitudes;
  readonly conSesion = this.authService.estaAutenticado();

  /** Textos editables de la página (con respaldo si el MID no responde). */
  readonly texto = this.alianzasService.texto.bind(this.alianzasService);

  constructor() {
    this.cargar();
    this.alianzasService.cargarTextos();
  }

  cargar(): void {
    this.alianzasService.cargarOfertas();
    this.alianzasService.cargarMisSolicitudes();
  }

  recargarSolicitudes(): void {
    this.alianzasService.cargarMisSolicitudes();
  }

  readonly familias = computed<FiltroFamilia[]>(() => {
    const tipos = new Set(this.ofertas().map((oferta) => oferta.familia));
    return ['Todos', ...tipos];
  });

  readonly beneficios: Beneficio[] = ['0% Interés', 'Cashback', 'Sin Cuota'];
  /** Los perfiles salen de las ofertas publicadas (los define el admin en cada ficha). */
  readonly perfiles = computed<Perfil[]>(() => {
    const perfiles = new Set(this.ofertas().flatMap((oferta) => oferta.perfiles));
    return [...perfiles].sort((a, b) => a.localeCompare(b, 'es'));
  });

  readonly familiaActiva = signal<FiltroFamilia>('Todos');
  readonly beneficioSeleccionado = signal<Beneficio | null>(null);
  readonly perfilSeleccionado = signal<Perfil | null>(null);
  readonly busqueda = signal('');

  seleccionarFamilia(familia: FiltroFamilia): void {
    this.familiaActiva.set(familia);
  }

  alternarBeneficio(beneficio: Beneficio): void {
    this.beneficioSeleccionado.set(
      this.beneficioSeleccionado() === beneficio ? null : beneficio
    );
  }

  alternarPerfil(perfil: Perfil): void {
    this.perfilSeleccionado.set(this.perfilSeleccionado() === perfil ? null : perfil);
  }

  limpiarFiltros(): void {
    this.familiaActiva.set('Todos');
    this.beneficioSeleccionado.set(null);
    this.perfilSeleccionado.set(null);
    this.busqueda.set('');
  }

  readonly hayFiltros = computed(
    () =>
      this.familiaActiva() !== 'Todos' ||
      this.beneficioSeleccionado() !== null ||
      this.perfilSeleccionado() !== null ||
      this.busqueda().trim() !== ''
  );

  // ---------- Listado ----------
  readonly productos = computed<Oferta[]>(() => {
    const texto = this.busqueda().toLowerCase().trim();
    const familia = this.familiaActiva();
    const beneficio = this.beneficioSeleccionado();
    const perfil = this.perfilSeleccionado();

    return this.ofertas()
      .filter((oferta) => {
        if (familia !== 'Todos' && oferta.familia !== familia) return false;
        if (beneficio && oferta.beneficio !== beneficio) return false;
        if (perfil && !oferta.perfiles.includes(perfil)) return false;
        if (!texto) return true;

        return (
          oferta.aliado.toLowerCase().includes(texto) ||
          oferta.categoria.toLowerCase().includes(texto) ||
          oferta.promesa.toLowerCase().includes(texto) ||
          oferta.descripcion.toLowerCase().includes(texto)
        );
      })
      .sort((a, b) => Number(b.destacada) - Number(a.destacada) || b.compatibilidad - a.compatibilidad);
  });

  readonly productoImagenPrioritaria = computed(() => this.productos().find((producto) => producto.imagen)?.id);

  /** La tabla comparativa solo aparece cuando hay una familia elegida con varios productos. */
  readonly comparables = computed<Oferta[]>(() => {
    const familia = this.familiaActiva();
    if (familia === 'Todos') return [];
    const productos = this.productos();
    return productos.length > 1 ? productos.slice(0, 3) : [];
  });

  conteoFamilia(familia: FiltroFamilia): number {
    if (familia === 'Todos') return this.ofertas().length;
    return this.ofertas().filter((o) => o.familia === familia).length;
  }

  // ---------- Cifras del encabezado ----------
  readonly totalProductos = computed(() => this.ofertas().length);

  /** Aliados distintos para la cinta bajo la banda (sin repetir si tienen varios productos). */
  readonly aliadosCinta = computed(() => {
    const vistos = new Map<string, string>();
    for (const o of this.ofertas()) if (o.aliado && !vistos.has(o.aliado)) vistos.set(o.aliado, o.tipo);
    return [...vistos].map(([nombre, tipo]) => ({ nombre, tipo }));
  });

  readonly esCifra = Number.isFinite;

  // Solo se comparan créditos y tarjetas: ahí la tasa es lo que cuesta el dinero.
  // En ahorro una tasa baja es peor para la persona, así que no entra en «Menor tasa».
  private readonly ofertasConCosto = computed(() =>
    this.ofertas().filter((oferta) => oferta.familia === 'Créditos' || oferta.familia === 'Tarjetas')
  );

  private readonly tasas = computed(() =>
    this.ofertasConCosto().map((oferta) => oferta.tasaDesde).filter((tasa): tasa is number => Number.isFinite(tasa))
  );

  readonly tasaMinima = computed(() => this.tasas().length ? Math.min(...this.tasas()) : null);

  readonly productoMenorTasa = computed(() => {
    const ofertas = this.ofertasConCosto();
    // Si a un crédito o tarjeta le falta la tasa, no se puede saber cuál gana.
    if (this.tasas().length !== ofertas.length) return null;
    const menores = ofertas.filter((oferta) => oferta.tasaDesde === this.tasaMinima());
    return menores.length === 1 ? menores[0].id : null;
  });

  /** La última barra del horizonte señala la tasa más baja. */
  readonly horizonteTasas = computed(() => {
    const tasas = [...this.tasas()].sort((a, b) => b - a);
    return tasas.length >= 2 ? tasas.map((tasa) => -tasa) : null;
  });

  readonly aprobacionInmediata = computed(() =>
    this.ofertas().some((oferta) => oferta.aprobacion === 'Inmediata')
  );

  formatTasa(tasa: number | null): string {
    if (!this.esCifra(tasa) || tasa === null) return 'Consultar';
    return `${tasa.toString().replace('.', ',')} % E.A.`;
  }

  formatPlazo(meses: number): string {
    if (!this.esCifra(meses)) return '';
    if (meses === 0) return 'Sin plazo';
    return `Hasta ${meses} meses`;
  }

  cuotaManejo(oferta: Oferta): string {
    return (
      oferta.tarifas.find((t) => t.concepto.toLowerCase().includes('cuota de manejo'))
        ?.valor ?? 'No aplica'
    );
  }

  // ---------- Navegación ----------
  verProducto(oferta: Oferta): void {
    this.router.navigate(['/alianzas/producto', oferta.id]);
  }

  solicitar(oferta: Oferta): void {
    this.router.navigate(['/alianzas/producto', oferta.id, 'solicitud']);
  }

}
