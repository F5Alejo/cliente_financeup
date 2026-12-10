// GUÍA: lógica de Metas: crear, editar, abonar, borrar y filtrar metas.
import { finalize } from 'rxjs';
import { afterNextRender, Component, computed, DOCUMENT, inject, Injector, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { FinanzasMenuComponent } from '../finanzas-menu/finanzas-menu';
import { MetasService, Meta } from '../../../services/metas';
import { ToastService } from '../../../shared/services/toast';
import { mensajeDeError } from '../../../services/api';
import { aIso } from '../../../services/finanzas';
import { aNumero, escribirConMiles } from '../../../shared/utils/miles';
import { CursoBannerComponent } from '../../../shared/components/curso-banner/curso-banner';
import { BandaSeccionComponent } from '../../../shared/components/banda-seccion/banda-seccion';
import { IconComponent } from '../../../shared/components/icon/icon';
import { MedidorComponent } from '../../../shared/graficas/medidor';
import { MonedaPipe } from '../../../pipes/moneda.pipe';
import { CifraAnimadaComponent } from '../../../shared/components/cifra-animada/cifra-animada';
import { pesos } from '../../../shared/graficas/comun';
import { BotonComponent } from '../../../shared/components/ui/boton/boton';
import { EstadoVacioComponent } from '../../../shared/components/estado-vacio/estado-vacio';
import { EsqueletoComponent } from '../../../shared/components/ui/esqueleto/esqueleto';

type Filtro = 'curso' | 'cumplidas' | 'todas';

/** Abonos rápidos sugeridos, en pesos. */
const ABONOS_RAPIDOS = [50_000, 100_000, 200_000];

@Component({
  selector: 'app-metas',
  imports: [CifraAnimadaComponent, EsqueletoComponent, FormsModule, FinanzasMenuComponent, CursoBannerComponent, BandaSeccionComponent, IconComponent, MedidorComponent, MonedaPipe, BotonComponent, EstadoVacioComponent],
  templateUrl: './metas.html',
  styleUrls: ['../finanzas-pagina.css', './metas.css'],
})
export class MetasComponent {
  private metasService = inject(MetasService);
  private toastService = inject(ToastService);
  private readonly documento = inject(DOCUMENT);
  private readonly injector = inject(Injector);

  readonly cargando = this.metasService.cargando;
  readonly cargaInicial = computed(() => this.cargando() && !this.metasService.metas().length);
  readonly error = this.metasService.error;

  constructor() {
    this.metasService.cargar();
  }

  recargar(): void {
    this.metasService.cargar();
  }

  readonly abonosRapidos = ABONOS_RAPIDOS;

  // ---------------------------------------------------------------
  // Listado, filtro y orden
  // ---------------------------------------------------------------

  filtro = signal<Filtro>('curso');
  readonly metaRecienCumplida = signal<number | null>(null);
  /** true: primero las que menos avance llevan (las que más atención piden). */
  ordenAscendente = signal(false);

  readonly filtros: { id: Filtro; etiqueta: string }[] = [
    { id: 'curso', etiqueta: 'En curso' },
    { id: 'cumplidas', etiqueta: 'Cumplidas' },
    { id: 'todas', etiqueta: 'Todas' },
  ];

  get metas(): Meta[] {
    const orden = this.ordenAscendente() ? 1 : -1;
    const filtro = this.filtro();
    return this.metasService.metas()
      .filter((m) => filtro === 'todas' || (filtro === 'cumplidas' ? m.cumplida : !m.cumplida))
      .sort((a, b) => (a.porcentaje - b.porcentaje) * orden);
  }

  conteo(filtro: Filtro): number {
    const todas = this.metasService.metas();
    if (filtro === 'todas') return todas.length;
    return todas.filter((m) => (filtro === 'cumplidas' ? m.cumplida : !m.cumplida)).length;
  }

  alternarOrden(): void {
    this.ordenAscendente.update((v) => !v);
  }

  cambiarFiltro(filtro: Filtro): void {
    this.metaRecienCumplida.set(null);
    this.filtro.set(filtro);
  }

  // ---------------------------------------------------------------
  // Resumen de la banda
  // ---------------------------------------------------------------

  get metasAlcanzadas(): number {
    return this.metasService.metas().filter((m) => m.cumplida).length;
  }

  get totalMetas(): number {
    return this.metasService.metas().length;
  }

  get totalAhorrado(): number {
    return this.metasService.metas().reduce((s, m) => s + m.actual, 0);
  }

  get totalObjetivo(): number {
    return this.metasService.metas().reduce((s, m) => s + m.objetivo, 0);
  }

  get pctGeneral(): number {
    return this.totalObjetivo > 0 ? Math.round((this.totalAhorrado / this.totalObjetivo) * 100) : 0;
  }

  /** Avance de cada meta de menor a mayor: el horizonte del fondo de la banda. */
  get horizonteMetas(): number[] {
    return this.metasService.metas().map((m) => m.porcentaje).sort((a, b) => a - b);
  }

  /** Suma de los aportes mensuales sugeridos de las metas en curso con fecha límite. */
  get aporteMensualTotal(): number {
    return this.metasService.metas().reduce((s, m) => s + (this.aporteMensual(m) ?? 0), 0);
  }

  // ---------------------------------------------------------------
  // Detalle de cada meta
  // ---------------------------------------------------------------

  faltante(meta: Meta): number {
    return Math.max(0, meta.objetivo - meta.actual);
  }

  /** Meses enteros que quedan hasta la fecha límite (mínimo 1), o null si no tiene fecha. */
  mesesRestantes(meta: Meta): number | null {
    if (!meta.fechaLimite) return null;
    const limite = new Date(`${meta.fechaLimite}T00:00:00`);
    const hoy = new Date();
    const meses = (limite.getFullYear() - hoy.getFullYear()) * 12 + (limite.getMonth() - hoy.getMonth());
    return Math.max(1, meses);
  }

  /** Cuánto apartar cada mes para llegar a tiempo, o null si no tiene fecha o ya se cumplió. */
  aporteMensual(meta: Meta): number | null {
    const meses = this.mesesRestantes(meta);
    if (meses === null || meta.cumplida) return null;
    return Math.ceil(this.faltante(meta) / meses / 1000) * 1000;
  }

  fechaLegible(fecha: string): string {
    return new Date(`${fecha}T00:00:00`).toLocaleDateString('es-CO', { month: 'long', year: 'numeric' });
  }

  // ---------------------------------------------------------------
  // Abonar dinero a una meta
  // ---------------------------------------------------------------

  readonly abonoPendiente = signal<{ rapido: number | null } | null>(null);
  metaAbonando = signal<number | null>(null);
  /** Texto del campo "Otro monto", con puntos de miles ("150.000"). */
  montoAbono = '';
  /** Para usar desde el HTML: (input)="montoAbono = escribirConMiles($event)". */
  protected readonly escribirConMiles = escribirConMiles;

  abrirAbono(id: number): void {
    if (this.abonoPendiente()) return;
    this.metaAbonando.set(id);
    this.montoAbono = '';
  }

  cancelarAbono(): void {
    if (this.abonoPendiente()) return;
    this.metaAbonando.set(null);
    this.montoAbono = '';
  }

  /** Abona lo escrito en "Otro monto" (pasa el texto "150.000" a número 150000). */
  abonarOtroMonto(meta: Meta): void {
    this.abonar(meta, aNumero(this.montoAbono));
  }

  abonar(meta: Meta, monto: number | null, rapido = false): void {
    if (this.abonoPendiente()) return;
    if (!monto || monto <= 0) {
      this.toastService.info('Escribe un monto mayor que cero.');
      return;
    }
    this.abonoPendiente.set({ rapido: rapido ? monto : null });
    this.metasService.abonar(meta, monto).pipe(
      finalize(() => this.abonoPendiente.set(null)),
    ).subscribe({
      next: (editada) => {
        if (editada.cumplida && !meta.cumplida) {
          this.metaRecienCumplida.set(editada.id);
          // La tarjeta conserva su medidor al completar un abono desde «En curso».
          if (this.filtro() === 'curso') this.filtro.set('todas');
          afterNextRender(() => {
            if (this.documento.activeElement === this.documento.body) {
              this.documento.getElementById('meta-titulo-' + editada.id)?.focus({ preventScroll: true });
            }
          }, { injector: this.injector });
        }
        this.toastService.success(
          editada.cumplida
            ? `¡Cumpliste «${meta.nombre}»!`
            : `Abonaste ${pesos(monto)} a «${meta.nombre}».`,
        );
        this.abonoPendiente.set(null);
        this.cancelarAbono();
      },
      error: (error) => this.toastService.error(mensajeDeError(error)),
    });
  }

  // ---------------------------------------------------------------
  // Nueva meta
  // ---------------------------------------------------------------

  readonly guardandoMeta = signal(false);
  mostrarFormularioMeta = signal(false);
  nombreNuevaMeta = '';
  /** Textos de los campos de dinero, con puntos de miles ("5.000.000"). */
  objetivoNuevaMeta = '';
  inicialNuevaMeta = '';
  fechaNuevaMeta = '';

  /** Fecha mínima para la fecha límite: hoy (se puede crear y cumplir una meta el mismo día).
   *  aIso usa la hora local; toISOString usaría UTC y en la noche daría mañana. */
  readonly fechaMinima = aIso(new Date());

  toggleFormularioMeta(): void {
    if (this.guardandoMeta()) return;
    this.mostrarFormularioMeta.update((v) => !v);
  }

  abrirFormularioMeta(): void {
    this.mostrarFormularioMeta.set(true);
    afterNextRender(() => this.documento.getElementById('nombre-nueva-meta')?.focus(), { injector: this.injector });
  }

  get aporteNuevaMeta(): number | null {
    const objetivo = aNumero(this.objetivoNuevaMeta);
    if (!this.fechaNuevaMeta || objetivo <= 0) return null;
    return this.aporteMensual({
      id: 0, nombre: '', icono: 'target', porcentaje: 0, cumplida: false,
      actual: aNumero(this.inicialNuevaMeta), objetivo, fechaLimite: this.fechaNuevaMeta,
    });
  }

  guardarNuevaMeta(): void {
    if (this.guardandoMeta()) return;
    const nombre = this.nombreNuevaMeta.trim();
    // Los campos tienen texto con puntos ("5.000.000"); al MID va el número (5000000)
    const objetivo = aNumero(this.objetivoNuevaMeta);
    if (!nombre || objetivo <= 0) {
      this.toastService.info('Ponle un nombre y un monto objetivo a la meta.');
      return;
    }

    this.guardandoMeta.set(true);
    this.metasService.agregarMeta({
      nombre,
      icono: 'target',
      actual: aNumero(this.inicialNuevaMeta),
      objetivo,
      fechaLimite: this.fechaNuevaMeta || undefined,
    }).pipe(finalize(() => this.guardandoMeta.set(false))).subscribe({
      next: () => {
        this.toastService.success('Meta creada.');
        this.nombreNuevaMeta = '';
        this.objetivoNuevaMeta = '';
        this.inicialNuevaMeta = '';
        this.fechaNuevaMeta = '';
        this.mostrarFormularioMeta.set(false);
        this.filtro.set('curso');
      },
      error: (error) => this.toastService.error(mensajeDeError(error)),
    });
  }
}
