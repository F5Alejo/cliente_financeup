import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { FinanzasAdminService, MetaAdmin } from '../../../services/finanzas-admin';
import { MonedaPipe } from '../../../pipes/moneda.pipe';
import { EstadoVacioComponent } from '../../../shared/components/estado-vacio/estado-vacio';
import { IconComponent } from '../../../shared/components/icon/icon';
import { KpiComponent } from '../../../shared/components/kpi/kpi';
import { PaginacionComponent } from '../../../shared/components/paginacion/paginacion';
import { crearPaginador, enlazarConShell, normalizarTexto } from '../../../shared/utils/lista';

type Pestana = '' | 'cumplidas' | 'progreso';
type Columna = 'nombre' | 'usuario' | 'actual' | 'objetivo' | 'porcentaje';

/** Meta con el avance ya calculado para la tabla */
interface FilaMeta extends MetaAdmin {
  porcentaje: number;
  cumplida: boolean;
  faltante: number;
}

/**
 * Metas de ahorro de todos los usuarios (GET /admin/finanzas).
 * Es solo lectura: cada usuario crea y abona sus metas desde Finanzas.
 */
@Component({
  selector: 'app-admin-metas',
  imports: [FormsModule, MonedaPipe, IconComponent, KpiComponent, PaginacionComponent, EstadoVacioComponent],
  templateUrl: './metas.html',
  styleUrl: './metas.css',
})
export class AdminMetasComponent {
  private finanzasAdmin = inject(FinanzasAdminService);

  readonly esqueletos = [1, 2, 3, 4];
  readonly pestanas: { valor: Pestana; etiqueta: string }[] = [
    { valor: '', etiqueta: 'Todas' },
    { valor: 'cumplidas', etiqueta: 'Cumplidas' },
    { valor: 'progreso', etiqueta: 'En progreso' },
  ];

  cargando = this.finanzasAdmin.cargando;
  error = this.finanzasAdmin.error;
  busqueda = signal('');
  pestana = signal<Pestana>('');
  orden = signal<{ columna: Columna; ascendente: boolean } | null>(null);

  metas = computed<FilaMeta[]>(() =>
    this.finanzasAdmin.metas().map((m) => {
      const porcentaje = m.objetivo > 0 ? Math.min(100, Math.round((m.actual / m.objetivo) * 100)) : 0;
      return { ...m, porcentaje, cumplida: m.objetivo > 0 && m.actual >= m.objetivo, faltante: Math.max(0, m.objetivo - m.actual) };
    })
  );

  total = computed(() => this.metas().length);
  cumplidas = computed(() => this.metas().filter((m) => m.cumplida).length);
  totalAhorrado = computed(() => this.metas().reduce((suma, m) => suma + m.actual, 0));
  totalFaltante = computed(() => this.metas().reduce((suma, m) => suma + m.faltante, 0));

  private base = computed(() => {
    const texto = normalizarTexto(this.busqueda().trim());
    return this.metas().filter((m) => !texto || normalizarTexto(`${m.nombre} ${m.usuario}`).includes(texto));
  });

  conteos = computed<Record<string, number>>(() => ({
    '': this.base().length,
    cumplidas: this.base().filter((m) => m.cumplida).length,
    progreso: this.base().filter((m) => !m.cumplida).length,
  }));

  filtradas = computed(() => {
    const pestana = this.pestana();
    let lista = [...this.base()];
    if (pestana === 'cumplidas') lista = lista.filter((m) => m.cumplida);
    if (pestana === 'progreso') lista = lista.filter((m) => !m.cumplida);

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
