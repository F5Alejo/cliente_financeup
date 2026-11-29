import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import * as XLSX from 'xlsx'; // misma librería que usa el libro mayor del usuario, para exportar a .xlsx
import { ToastService } from '../../../shared/services/toast';
import { FinanzasAdminService } from '../../../services/finanzas-admin';
import { AuthService } from '../../../services/auth';

@Component({
  selector: 'app-admin-libro-mayor',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './libro-mayor.html',
  styleUrl: './libro-mayor.css',
})
export class AdminLibroMayorComponent {
  private toastService = inject(ToastService);
  /** Exportar del panel (PDF, Excel, CSV) pide el permiso reportes.exportar */
  readonly puedeExportar = inject(AuthService).puede('reportes.exportar');
  private finanzasAdmin = inject(FinanzasAdminService);

  /** Libros mayores de todos los usuarios, traídos del MID */
  libros = this.finanzasAdmin.libros;
  cargando = this.finanzasAdmin.cargando;
  error = this.finanzasAdmin.error;

  /** 0 = todavía no se ha escogido: se muestra el primero de la lista */
  usuarioSeleccionadoId = signal<number>(0);

  libroSeleccionado = computed(() => {
    const libros = this.libros();
    return libros.find(l => l.usuarioId === this.usuarioSeleccionadoId()) ?? libros[0] ?? null;
  });

  constructor() {
    this.finanzasAdmin.cargarLibros();
  }

  seleccionarUsuario(id: number | string): void {
    this.usuarioSeleccionadoId.set(Number(id));
  }

  /** ----- Totales del usuario seleccionado ----- */
  totalIngresosUsuario = computed(() =>
    (this.libroSeleccionado()?.filas ?? []).reduce((s, f) => s + f.ingreso, 0)
  );
  totalEgresosUsuario = computed(() =>
    (this.libroSeleccionado()?.filas ?? []).reduce((s, f) => s + f.egreso, 0)
  );
  resultadoUsuario = computed(() => this.totalIngresosUsuario() - this.totalEgresosUsuario());

  /** ----- Totales agregados de toda la plataforma ----- */
  totalIngresosPlataforma = computed(() =>
    this.libros().reduce((s, l) => s + l.filas.reduce((s2, f) => s2 + f.ingreso, 0), 0)
  );
  totalEgresosPlataforma = computed(() =>
    this.libros().reduce((s, l) => s + l.filas.reduce((s2, f) => s2 + f.egreso, 0), 0)
  );
  usuariosActivos = computed(() => this.libros().length);

  /** Descarga en .xlsx las filas del usuario que está seleccionado en el filtro. */
  exportarLibro(): void {
    const libro = this.libroSeleccionado();
    if (!libro) return;

    const datos = libro.filas.map(f => ({
      Fecha: f.fecha,
      Concepto: f.concepto,
      Categoria: f.categoria,
      Ingreso: f.ingreso,
      Egreso: f.egreso,
    }));
    const hoja = XLSX.utils.json_to_sheet(datos);
    const archivo = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(archivo, hoja, 'Libro mayor');
    XLSX.writeFile(archivo, `libro-mayor-${libro.nombreUsuario}.xlsx`);
    this.toastService.success(`Exportando el libro mayor de ${libro.nombreUsuario}…`);
  }

  /** Descarga en .xlsx las filas de TODOS los usuarios juntas, con una
   *  columna extra "Usuario" para saber de quién es cada movimiento. */
  exportarConsolidado(): void {
    const datos = this.libros().flatMap(l =>
      l.filas.map(f => ({
        Usuario: l.nombreUsuario,
        Fecha: f.fecha,
        Concepto: f.concepto,
        Categoria: f.categoria,
        Ingreso: f.ingreso,
        Egreso: f.egreso,
      }))
    );
    const hoja = XLSX.utils.json_to_sheet(datos);
    const archivo = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(archivo, hoja, 'Consolidado');
    XLSX.writeFile(archivo, 'libro-mayor-consolidado.xlsx');
    this.toastService.success('Exportando el consolidado de todos los usuarios…');
  }

  formatearCOP(valor: number): string {
    return `$${Math.round(valor).toLocaleString('es-CO')}`;
  }
}