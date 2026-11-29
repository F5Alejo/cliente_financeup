import { Component, WritableSignal, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../../services/auth';
import { FinanzasAdminService } from '../../../services/finanzas-admin';
import { IconComponent } from '../../../shared/components/icon/icon';
import { AccionMenu, RowMenuComponent } from '../../../shared/components/row-menu/row-menu';
import { ToastService } from '../../../shared/services/toast';
import { MonedaPipe } from '../../../pipes/moneda.pipe';
import { formatearFecha } from '../../../shared/utils/fechas';
import { exportarCsv, exportarExcel } from '../../../shared/utils/exportar';
import { enlazarConShell, normalizarTexto } from '../../../shared/utils/lista';

type FiltroTipo = '' | 'ingreso' | 'gasto';

const TAMANO_PAGINA = 8;

/**
 * Movimientos de todos los usuarios (GET /admin/finanzas).
 * Es solo lectura: cada usuario crea y edita sus propios movimientos desde Finanzas.
 */
@Component({
  selector: 'app-admin-finanzas',
  imports: [FormsModule, IconComponent, RowMenuComponent, MonedaPipe],
  templateUrl: './finanzas.html',
  styleUrl: './finanzas.css',
})
export class AdminFinanzasComponent {
  private finanzasAdmin = inject(FinanzasAdminService);
  /** Exportar del panel (Excel, CSV) pide el permiso reportes.exportar */
  readonly puedeExportar = inject(AuthService).puede('reportes.exportar');
  private toastService = inject(ToastService);

  readonly pestanas: { valor: FiltroTipo; etiqueta: string }[] = [
    { valor: '', etiqueta: 'Todos' },
    { valor: 'ingreso', etiqueta: 'Ingresos' },
    { valor: 'gasto', etiqueta: 'Gastos' },
  ];
  readonly accionesExportar: AccionMenu[] = [
    { id: 'excel', etiqueta: 'Excel (.xlsx)', icono: 'file-text' },
    { id: 'csv', etiqueta: 'CSV (.csv)', icono: 'file-text' },
  ];
  readonly esqueletos = [1, 2, 3, 4, 5, 6];

  movimientos = this.finanzasAdmin.movimientos;
  cargando = this.finanzasAdmin.cargando;
  error = this.finanzasAdmin.error;

  busqueda = signal('');
  filtroTipo = signal<FiltroTipo>('');
  filtroCategoria = signal('');
  fechaDesde = signal('');
  fechaHasta = signal('');
  avanzados = signal(false);
  pagina = signal(1);

  totalIngresos = computed(() => this.sumar('ingreso'));
  totalGastos = computed(() => this.sumar('gasto'));
  balance = computed(() => this.totalIngresos() - this.totalGastos());
  porcentajeGasto = computed(() => (this.totalIngresos() ? Math.round((this.totalGastos() / this.totalIngresos()) * 100) : 0));
  anchoIngresos = computed(() => this.ancho(this.totalIngresos()));
  anchoGastos = computed(() => this.ancho(this.totalGastos()));
  totalUsuarios = computed(() => new Set(this.movimientos().map((m) => m.usuario)).size);

  categoriasUsadas = computed(() =>
    [...new Set(this.movimientos().map((m) => m.categoria || 'Sin categoría'))].sort((a, b) => a.localeCompare(b, 'es'))
  );

  gastosPorCategoria = computed(() => {
    const totales = new Map<string, number>();
    for (const m of this.movimientos().filter((mov) => mov.tipo === 'gasto')) {
      const categoria = m.categoria || 'Sin categoría';
      totales.set(categoria, (totales.get(categoria) ?? 0) + m.valor);
    }
    const total = this.totalGastos();
    return [...totales]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([categoria, valor]) => ({ categoria, valor, pct: total ? Math.round((valor / total) * 100) : 0 }));
  });

  filtrosAvanzadosActivos = computed(
    () => (this.filtroCategoria() ? 1 : 0) + (this.fechaDesde() ? 1 : 0) + (this.fechaHasta() ? 1 : 0)
  );
  hayFiltros = computed(() => !!(this.busqueda().trim() || this.filtroTipo() || this.filtrosAvanzadosActivos()));

  private baseFiltrada = computed(() => {
    const texto = normalizarTexto(this.busqueda().trim());
    const categoria = this.filtroCategoria();
    const desde = this.fechaDesde();
    const hasta = this.fechaHasta();

    return this.movimientos()
      .filter((m) => {
        if (texto && !normalizarTexto(`${m.concepto} ${m.categoria} ${m.usuario}`).includes(texto)) return false;
        if (categoria && (m.categoria || 'Sin categoría') !== categoria) return false;
        if (desde && m.fecha < desde) return false;
        if (hasta && m.fecha > hasta) return false;
        return true;
      })
      .sort((a, b) => b.fecha.localeCompare(a.fecha) || b.id - a.id);
  });

  conteos = computed<Record<string, number>>(() => {
    const base = this.baseFiltrada();
    return {
      '': base.length,
      ingreso: base.filter((m) => m.tipo === 'ingreso').length,
      gasto: base.filter((m) => m.tipo === 'gasto').length,
    };
  });

  filtrados = computed(() => {
    const tipo = this.filtroTipo();
    return tipo ? this.baseFiltrada().filter((m) => m.tipo === tipo) : this.baseFiltrada();
  });

  totalPaginas = computed(() => Math.max(1, Math.ceil(this.filtrados().length / TAMANO_PAGINA)));
  paginaActual = computed(() => Math.min(this.pagina(), this.totalPaginas()));
  rango = computed(() => {
    const inicio = (this.paginaActual() - 1) * TAMANO_PAGINA;
    return { desde: inicio + 1, hasta: Math.min(inicio + TAMANO_PAGINA, this.filtrados().length) };
  });
  filas = computed(() => {
    const inicio = (this.paginaActual() - 1) * TAMANO_PAGINA;
    return this.filtrados().slice(inicio, inicio + TAMANO_PAGINA);
  });

  constructor() {
    this.finanzasAdmin.cargar();
    enlazarConShell((termino) => {
      this.busqueda.set(termino);
      this.pagina.set(1);
    });
  }

  recargar(): void {
    this.finanzasAdmin.cargar();
  }

  fecha(valor: string): string {
    return formatearFecha(valor);
  }

  filtrar<T>(senal: WritableSignal<T>, valor: T): void {
    senal.set(valor);
    this.pagina.set(1);
  }

  limpiarFiltros(): void {
    this.busqueda.set('');
    this.filtroTipo.set('');
    this.filtroCategoria.set('');
    this.fechaDesde.set('');
    this.fechaHasta.set('');
    this.pagina.set(1);
  }

  cambiarPagina(delta: number): void {
    this.pagina.set(Math.min(Math.max(1, this.paginaActual() + delta), this.totalPaginas()));
  }

  exportar(formato: string): void {
    const filas = this.filtrados().map((m) => ({
      Usuario: m.usuario,
      Fecha: m.fecha,
      Concepto: m.concepto,
      Categoría: m.categoria,
      Tipo: m.tipo === 'ingreso' ? 'Ingreso' : 'Gasto',
      Valor: m.valor,
    }));

    if (filas.length === 0) {
      this.toastService.info('No hay movimientos para exportar con los filtros actuales.');
      return;
    }

    if (formato === 'excel') {
      exportarExcel('movimientos-financeup', 'Movimientos', filas);
    } else {
      exportarCsv('movimientos-financeup', filas);
    }
    this.toastService.success(`Se exportaron ${filas.length} movimientos.`);
  }

  private sumar(tipo: 'ingreso' | 'gasto'): number {
    return this.movimientos()
      .filter((m) => m.tipo === tipo)
      .reduce((suma, m) => suma + m.valor, 0);
  }

  private ancho(valor: number): number {
    const mayor = Math.max(this.totalIngresos(), this.totalGastos());
    return mayor ? Math.max(4, Math.round((valor / mayor) * 100)) : 0;
  }
}
