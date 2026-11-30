import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy, Component, Directive, ElementRef, TemplateRef,
  computed, contentChildren, inject, input, linkedSignal, model, output, signal, viewChild,
} from '@angular/core';
import { crearPaginador, normalizarTexto } from '../../utils/lista';
import { EstadoVacioComponent } from '../estado-vacio/estado-vacio';
import { IconComponent, NombreIcono } from '../icon/icon';
import { PaginacionComponent } from '../paginacion/paginacion';
import { BotonComponent } from '../ui/boton/boton';
import { EsqueletoComponent } from '../ui/esqueleto/esqueleto';

export interface ColumnaTabla<T> {
  clave: string;
  titulo: string;
  valor?: (fila: T) => string | number | null | undefined;
  ordenable?: boolean;
  derecha?: boolean;
  acciones?: boolean;
}

export interface FiltroTabla<T> {
  etiqueta: string;
  coincide?: (fila: T) => boolean;
}

type Direccion = 'ascending' | 'descending';
const ICONO_ORDEN = {
  none: 'arrow-up-down',
  ascending: 'arrow-up',
  descending: 'arrow-down',
} as const;

@Directive({ selector: 'ng-template[appCeldaTabla]' })
export class CeldaTablaDirective<T> {
  appCeldaTabla = input.required<TablaAdminComponent<T>>();
  columna = input.required<string>();
  plantilla = inject<TemplateRef<{ $implicit: T }>>(TemplateRef);

  // La referencia a la tabla le da a let-fila el tipo de sus datos.
  static ngTemplateContextGuard<T>(
    _directiva: CeldaTablaDirective<T>,
    _contexto: unknown,
  ): _contexto is { $implicit: T } {
    return true;
  }
}

@Component({
  selector: 'app-tabla-admin',
  imports: [NgTemplateOutlet, IconComponent, EstadoVacioComponent, EsqueletoComponent, PaginacionComponent, BotonComponent],
  templateUrl: './tabla-admin.html',
  styleUrl: './tabla-admin.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TablaAdminComponent<T> {
  idTabla = input.required<string>();
  titulo = input.required<string>();
  datos = input.required<readonly T[]>();
  columnas = input.required<readonly ColumnaTabla<T>[]>();
  identificar = input.required<(fila: T) => string | number>();
  unidad = input('registros');
  ordenInicial = input('');
  buscar = input<((fila: T) => string) | null>(null);
  etiquetaBusqueda = input('Buscar');
  busqueda = model('');
  filtros = input<readonly FiltroTabla<T>[]>([]);
  etiquetaFiltros = input('Filtrar');
  mostrarConteos = input(false);
  filtroExterno = input<((fila: T) => boolean) | null>(null);
  limpiarExternos = output<void>();
  cargando = input(false);
  error = input('');
  tituloError = input('No pudimos cargar los datos.');
  reintentar = output<void>();
  tituloVacio = input('Aún no hay registros.');
  textoVacio = input('');
  iconoVacio = input<NombreIcono>('inbox');

  private celdas = contentChildren<CeldaTablaDirective<T>>(CeldaTablaDirective);
  private campoBusqueda = viewChild<ElementRef<HTMLInputElement>>('campoBusqueda');
  private primerFiltro = viewChild<ElementRef<HTMLButtonElement>>('primerFiltro');
  private filtro = signal(0);
  private orden = linkedSignal<{ clave: string; direccion: Direccion }>(
    () => ({ clave: this.ordenInicial(), direccion: 'ascending' }),
  );
  private cotejo = new Intl.Collator('es-CO', { numeric: true, sensitivity: 'base' });

  plantillas = computed(() => new Map(this.celdas().map((celda) => [celda.columna(), celda.plantilla])));
  termino = computed(() => this.busqueda().trim());
  mostrandoEsqueleto = computed(() => this.cargando() && !this.datos().length);
  esqueletos = [1, 2, 3, 4];
  hayOrdenables = computed(() => this.columnas().some((columna) => columna.ordenable));

  private base = computed(() => {
    const leer = this.buscar();
    const termino = normalizarTexto(this.termino());
    const externo = this.filtroExterno();
    return this.datos().filter((fila) =>
      (!externo || externo(fila)) && (!leer || !termino || normalizarTexto(leer(fila)).includes(termino)),
    );
  });

  chips = computed(() => this.filtros().map((filtro, indice) => ({
    ...filtro,
    activo: indice === this.filtro(),
    total: this.mostrarConteos() ? this.aplicarFiltro(this.base(), filtro).length : null,
  })));

  hayFiltros = computed(() => !!(
    (this.buscar() && this.termino()) || this.filtros()[this.filtro()]?.coincide || this.filtroExterno()
  ));
  tituloSinResultados = computed(() => this.termino()
    ? `Ningún resultado para «${this.termino()}»`
    : 'Ningún resultado para los filtros aplicados.',
  );

  private filtrados = computed(() => this.aplicarFiltro(this.base(), this.filtros()[this.filtro()]));
  ordenados = computed(() => {
    const { clave, direccion } = this.orden();
    const leer = this.columnas().find((columna) => columna.clave === clave && columna.ordenable)?.valor;
    if (!leer) return this.filtrados();

    return [...this.filtrados()].sort((a, b) => {
      const primero = leer(a);
      const segundo = leer(b);
      // Los datos ausentes quedan al final en ambos sentidos.
      if (primero == null) return segundo == null ? 0 : 1;
      if (segundo == null) return -1;
      const diferencia = typeof primero === 'number' && typeof segundo === 'number'
        ? primero - segundo
        : this.cotejo.compare(String(primero), String(segundo));
      return direccion === 'ascending' ? diferencia : -diferencia;
    });
  });

  private reinicioPagina = computed(() => ({
    termino: this.termino(),
    filtro: this.filtro(),
    externo: this.filtroExterno(),
    orden: this.orden(),
  }));
  paginador = crearPaginador(() => this.filtrados().length, 8, this.reinicioPagina);
  filas = computed(() => this.paginador.recortar(this.ordenados()));

  private aplicarFiltro(filas: readonly T[], filtro?: FiltroTabla<T>): readonly T[] {
    return filtro?.coincide ? filas.filter(filtro.coincide) : filas;
  }

  elegirFiltro(indice: number): void {
    this.filtro.set(indice);
  }

  ordenar(clave: string): void {
    const direccion = this.ordenDe(clave) === 'ascending' ? 'descending' : 'ascending';
    this.orden.set({ clave, direccion });
  }

  ordenDe(clave: string): Direccion | 'none' {
    const orden = this.orden();
    return orden.clave === clave ? orden.direccion : 'none';
  }

  iconoOrden(clave: string): NombreIcono {
    return ICONO_ORDEN[this.ordenDe(clave)];
  }

  limpiarFiltros(): void {
    this.busqueda.set('');
    this.filtro.set(0);
    this.limpiarExternos.emit();
    const destino = this.campoBusqueda()?.nativeElement ?? this.primerFiltro()?.nativeElement;
    destino?.focus();
  }
}
