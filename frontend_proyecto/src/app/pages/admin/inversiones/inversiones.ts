import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { FinanzasAdminService, InversionAdmin } from '../../../services/finanzas-admin';
import { MonedaPipe } from '../../../pipes/moneda.pipe';
import { EstadoVacioComponent } from '../../../shared/components/estado-vacio/estado-vacio';
import { IconComponent } from '../../../shared/components/icon/icon';
import { KpiComponent } from '../../../shared/components/kpi/kpi';
import { PaginacionComponent } from '../../../shared/components/paginacion/paginacion';
import { crearPaginador, enlazarConShell, normalizarTexto } from '../../../shared/utils/lista';

type Pestana = '' | 'ganancia' | 'perdida';
type Columna = 'nombre' | 'usuario' | 'monto' | 'rendimiento' | 'porcentaje';

/** Inversión con la rentabilidad ya calculada para la tabla */
interface FilaInversion extends InversionAdmin {
  porcentaje: number;
}

/** Cuántos usuarios se muestran en la tarjeta de distribución */
const TOP_USUARIOS = 5;

/**
 * Inversiones de todos los usuarios (GET /admin/finanzas).
 * Es solo lectura: cada usuario registra las suyas desde Finanzas.
 */
@Component({
  selector: 'app-admin-inversiones',
  imports: [FormsModule, MonedaPipe, IconComponent, KpiComponent, PaginacionComponent, EstadoVacioComponent],
  templateUrl: './inversiones.html',
  styleUrl: './inversiones.css',
})
export class AdminInversionesComponent {
  private finanzasAdmin = inject(FinanzasAdminService);

  readonly esqueletos = [1, 2, 3, 4];
  readonly pestanas: { valor: Pestana; etiqueta: string }[] = [
    { valor: '', etiqueta: 'Todas' },
    { valor: 'ganancia', etiqueta: 'Con ganancia' },
    { valor: 'perdida', etiqueta: 'Con pérdida' },
  ];

  cargando = this.finanzasAdmin.cargando;
  error = this.finanzasAdmin.error;
  busqueda = signal('');
  pestana = signal<Pestana>('');
  orden = signal<{ columna: Columna; ascendente: boolean } | null>(null);

  inversiones = computed<FilaInversion[]>(() =>
    this.finanzasAdmin.inversiones().map((i) => ({
      ...i,
      porcentaje: i.monto > 0 ? Math.round((i.rendimiento / i.monto) * 1000) / 10 : 0,
    }))
  );

  totalInvertido = computed(() => this.inversiones().reduce((suma, i) => suma + i.monto, 0));
  totalRendimiento = computed(() => this.inversiones().reduce((suma, i) => suma + i.rendimiento, 0));
  rendimientoGlobal = computed(() =>
    this.totalInvertido() > 0 ? Math.round((this.totalRendimiento() / this.totalInvertido()) * 1000) / 10 : 0
  );
  totalUsuarios = computed(() => new Set(this.inversiones().map((i) => i.usuario)).size);

  /** Los usuarios con más dinero invertido y su parte del total */
  porUsuario = computed(() => {
    const montos = new Map<string, number>();
    for (const i of this.inversiones()) montos.set(i.usuario, (montos.get(i.usuario) ?? 0) + i.monto);
    const total = this.totalInvertido();
    return [...montos.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, TOP_USUARIOS)
      .map(([usuario, valor]) => ({ usuario, valor, pct: total ? Math.round((valor / total) * 100) : 0 }));
  });

  private base = computed(() => {
    const texto = normalizarTexto(this.busqueda().trim());
    return this.inversiones().filter((i) => !texto || normalizarTexto(`${i.nombre} ${i.usuario}`).includes(texto));
  });

  conteos = computed<Record<string, number>>(() => ({
    '': this.base().length,
    ganancia: this.base().filter((i) => i.rendimiento >= 0).length,
    perdida: this.base().filter((i) => i.rendimiento < 0).length,
  }));

  filtradas = computed(() => {
    const pestana = this.pestana();
    let lista = [...this.base()];
    if (pestana === 'ganancia') lista = lista.filter((i) => i.rendimiento >= 0);
    if (pestana === 'perdida') lista = lista.filter((i) => i.rendimiento < 0);

    const orden = this.orden();
    if (!orden) return lista;
    return lista.sort((a, b) => {
      const x = a[orden.columna];
      const y = b[orden.columna];
      const comparacion = typeof x === 'number' ? x - (y as number) : String(x).localeCompare(String(y), 'es');
      return orden.ascendente ? comparacion : -comparacion;
    });
  });

  paginador = crearPaginador(() => this.filtradas().length);
  filas = computed(() => this.paginador.recortar(this.filtradas()));

  constructor() {
    this.finanzasAdmin.cargar();
    enlazarConShell((texto) => this.filtrar(this.busqueda, texto));
  }

  recargar(): void {
    this.finanzasAdmin.cargar();
  }

  filtrar<T>(senal: { set(valor: T): void }, valor: T): void {
    senal.set(valor);
    this.paginador.reiniciar();
  }

  limpiarFiltros(): void {
    this.busqueda.set('');
    this.pestana.set('');
    this.paginador.reiniciar();
  }

  ordenarPor(columna: Columna): void {
    const actual = this.orden();
    this.orden.set(actual?.columna === columna ? { columna, ascendente: !actual.ascendente } : { columna, ascendente: true });
    this.paginador.reiniciar();
  }

  flecha(columna: Columna): string {
    const actual = this.orden();
    return actual?.columna === columna ? (actual.ascendente ? '↑' : '↓') : '';
  }

  ariaOrden(columna: Columna): 'ascending' | 'descending' | 'none' {
    const actual = this.orden();
    return actual?.columna === columna ? (actual.ascendente ? 'ascending' : 'descending') : 'none';
  }
}
