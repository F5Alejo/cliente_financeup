// GUÍA: SERVICE: habla con el MID por los movimientos (/movimientos) y guarda la lista.
import { HttpClient } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';

import { NombreIcono } from '../shared/components/icon/icon';
import { API_URL, mensajeDeError } from './api';
import { AuthService } from './auth';

export interface Movimiento {
  id: number;
  fecha: string; // formato YYYY-MM-DD
  concepto: string;
  categoria: string;
  tipo: 'ingreso' | 'gasto';
  valor: number;
  metodoPago?: string;
  observaciones?: string;
}

/** Lo que responde POST /movimientos/importar. */
export interface ResultadoImportar {
  modo: string;
  validos: number;
  guardados: number;
  errores: { fila: number; concepto: string; motivo: string }[] | null;
}

/** Ícono de cada categoría, para mostrarlo en el dashboard de Finanzas
 *  sin tener que guardar un ícono aparte en cada movimiento. */
const ICONOS_POR_CATEGORIA: Record<string, NombreIcono> = {
  'Vivienda': 'home',
  'Alimentación': 'utensils',
  'Transporte': 'car',
  'Salud': 'heart-pulse',
  'Entretenimiento': 'film',
  'Servicios': 'zap',
  'Educación': 'graduation-cap',
  'Gastos hormiga': 'coffee',
  'Salario': 'briefcase',
  'Otros ingresos': 'laptop',
  'Ahorro': 'piggy-bank',
  'Otros': 'package',
};

/** Fecha en formato 'YYYY-MM-DD' (hora local). */
export function aIso(fecha: Date): string {
  const mm = String(fecha.getMonth() + 1).padStart(2, '0');
  const dd = String(fecha.getDate()).padStart(2, '0');
  return `${fecha.getFullYear()}-${mm}-${dd}`;
}

/** Ingresos y gastos de un mes. */
export interface ResumenMes {
  /** 'YYYY-MM' */
  clave: string;
  /** Nombre corto del mes: «jun». */
  etiqueta: string;
  ingresos: number;
  gastos: number;
}

/** Total de gasto de una categoría. */
export interface GastoCategoria {
  etiqueta: string;
  valor: number;
}

/**
 * Movimientos del usuario de la sesión, guardados en el backend.
 * Lee con GET /movimientos/usuario/:id y crea, edita y borra con
 * POST, PUT y DELETE /movimientos (el MID saca el dueño del token).
 * El dashboard de Finanzas y el Libro Mayor leen la misma lista.
 */
@Injectable({ providedIn: 'root' })
export class FinanzasService {
  private http = inject(HttpClient);
  private auth = inject(AuthService);

  readonly movimientos = signal<Movimiento[]>([]);
  readonly cargando = signal(false);
  readonly error = signal('');

  /** Trae los movimientos del usuario que inició sesión. */
  cargar(): void {
    const id = this.auth.obtenerUsuario()?.id;
    if (!id) return;
    console.log(`[FinanceUp] finanzas.ts cargar(): GET /movimientos/usuario/${id}`);
    this.cargando.set(true);
    this.error.set('');

    this.http.get<Movimiento[] | null>(`${API_URL}/movimientos/usuario/${id}`).subscribe({
      next: (lista) => {
        this.movimientos.set(lista ?? []);
        this.cargando.set(false);
      },
      error: (error) => {
        this.error.set(mensajeDeError(error));
        this.cargando.set(false);
      },
    });
  }

  agregarMovimiento(datos: Omit<Movimiento, 'id'>): Observable<Movimiento> {
    console.log('[FinanceUp] finanzas.ts agregarMovimiento(): POST /movimientos');
    return this.http.post<Movimiento>(`${API_URL}/movimientos`, datos).pipe(
      tap((nuevo) => this.movimientos.update((lista) => [...lista, nuevo])),
    );
  }

  /** Guarda las filas del Excel en una sola llamada y vuelve a cargar la lista. */
  agregarMovimientos(lista: Omit<Movimiento, 'id'>[]): Observable<ResultadoImportar> {
    const id = this.auth.obtenerUsuario()?.id;
    return this.http
      .post<ResultadoImportar>(`${API_URL}/movimientos/importar`, { id_usuario: id, modo: 'confirmar', movimientos: lista })
      .pipe(tap(() => this.cargar()));
  }

  /** El PUT reemplaza el movimiento entero: hay que mandar todos sus datos. */
  editarMovimiento(id: number, datos: Omit<Movimiento, 'id'>): Observable<Movimiento> {
    console.log(`[FinanceUp] finanzas.ts editarMovimiento(): PUT /movimientos/${id}`);
    return this.http.put<Movimiento>(`${API_URL}/movimientos/${id}`, datos).pipe(
      tap((editado) => this.movimientos.update((lista) => lista.map((m) => (m.id === id ? editado : m)))),
    );
  }

  eliminarMovimiento(id: number): Observable<unknown> {
    console.log(`[FinanceUp] finanzas.ts eliminarMovimiento(): DELETE /movimientos/${id}`);
    return this.http.delete(`${API_URL}/movimientos/${id}`).pipe(
      tap(() => this.movimientos.update((lista) => lista.filter((m) => m.id !== id))),
    );
  }

  /** Ícono a mostrar para una categoría (usado en las tarjetas de Finanzas). */
  iconoPorCategoria(categoria: string): NombreIcono {
    return ICONOS_POR_CATEGORIA[categoria] ?? 'wallet';
  }

  /** Ingresos y gastos de los últimos `meses` meses, del más antiguo al actual (incluye meses en cero). */
  resumenMensual(meses = 6, hoy = new Date()): ResumenMes[] {
    const movimientos = this.movimientos();
    const lista: ResumenMes[] = [];
    for (let atras = meses - 1; atras >= 0; atras--) {
      const fecha = new Date(hoy.getFullYear(), hoy.getMonth() - atras, 1);
      const clave = aIso(fecha).slice(0, 7);
      const delMes = movimientos.filter((m) => m.fecha.startsWith(clave));
      lista.push({
        clave,
        etiqueta: fecha.toLocaleDateString('es-CO', { month: 'short' }).replace('.', ''),
        ingresos: delMes.filter((m) => m.tipo === 'ingreso').reduce((s, m) => s + m.valor, 0),
        gastos: delMes.filter((m) => m.tipo === 'gasto').reduce((s, m) => s + m.valor, 0),
      });
    }
    return lista;
  }

  /** Gasto por categoría de un mes ('YYYY-MM') o de todo el historial, de mayor a menor. */
  gastosPorCategoria(clave?: string): GastoCategoria[] {
    const mapa = new Map<string, number>();
    for (const m of this.movimientos()) {
      if (m.tipo !== 'gasto' || (clave && !m.fecha.startsWith(clave))) continue;
      const categoria = m.categoria || 'Sin categoría';
      mapa.set(categoria, (mapa.get(categoria) ?? 0) + m.valor);
    }
    return [...mapa.entries()].map(([etiqueta, valor]) => ({ etiqueta, valor })).sort((a, b) => b.valor - a.valor);
  }
}
