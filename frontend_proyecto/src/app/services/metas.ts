// GUÍA: SERVICE: habla con el MID por las metas (/metas) y guarda la lista.
import { HttpClient } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { map, Observable, tap } from 'rxjs';

import { NombreIcono } from '../shared/components/icon/icon';
import { API_URL, mensajeDeError } from './api';
import { AuthService } from './auth';

export interface Meta {
  id: number;
  nombre: string;
  icono: NombreIcono;
  porcentaje: number;
  actual: number;
  objetivo: number;
  cumplida: boolean;
  /** Fecha en la que se quiere lograr ('YYYY-MM-DD'), opcional. */
  fechaLimite?: string;
}

export interface NuevaMeta {
  nombre: string;
  icono: NombreIcono;
  actual: number;
  objetivo: number;
  fechaLimite?: string;
}

/** Lo que responde GET /metas/usuario/:id. */
interface RespuestaMetas {
  metas: Meta[] | null;
}

/** El MID manda la fecha límite vacía cuando la meta no tiene una. */
function limpiar(meta: Meta): Meta {
  return { ...meta, fechaLimite: meta.fechaLimite || undefined };
}

/**
 * Metas de ahorro del usuario de la sesión, guardadas en el backend.
 * Lee con GET /metas/usuario/:id; crea, edita, abona y borra con
 * /metas (el MID saca el dueño del token).
 */
@Injectable({ providedIn: 'root' })
export class MetasService {
  private http = inject(HttpClient);
  private auth = inject(AuthService);

  readonly metas = signal<Meta[]>([]);
  readonly cargando = signal(false);
  readonly error = signal('');

  /** Trae las metas del usuario que inició sesión. */
  cargar(): void {
    const id = this.auth.obtenerUsuario()?.id;
    if (!id) return;
    this.cargando.set(true);
    this.error.set('');

    console.log(`[FinanceUp] metas.ts cargar(): GET /metas/usuario/${id}`);
    this.http.get<RespuestaMetas>(`${API_URL}/metas/usuario/${id}`).subscribe({
      next: (datos) => {
        this.metas.set((datos.metas ?? []).map(limpiar));
        this.cargando.set(false);
      },
      error: (error) => {
        this.error.set(mensajeDeError(error));
        this.cargando.set(false);
      },
    });
  }

  agregarMeta(datos: NuevaMeta): Observable<Meta> {
    console.log('[FinanceUp] metas.ts agregarMeta(): POST /metas');
    return this.http.post<Meta>(`${API_URL}/metas`, datos).pipe(
      map(limpiar),
      tap((nueva) => this.metas.update((lista) => [...lista, nueva])),
    );
  }

  /** El PUT reemplaza la meta entera: se mezclan los cambios con lo que ya tiene. */
  editarMeta(meta: Meta, cambios: Partial<NuevaMeta>): Observable<Meta> {
    const datos: NuevaMeta = {
      nombre: meta.nombre,
      icono: meta.icono,
      actual: meta.actual,
      objetivo: meta.objetivo,
      fechaLimite: meta.fechaLimite,
      ...cambios,
    };
    return this.http.put<Meta>(`${API_URL}/metas/${meta.id}`, datos).pipe(
      map(limpiar),
      tap((editada) => this.reemplazar(editada)),
    );
  }

  /** Suma un abono a lo ahorrado (PUT /metas/:id/abono) y recalcula el porcentaje. */
  abonar(meta: Meta, valor: number): Observable<Meta> {
    console.log(`[FinanceUp] metas.ts abonar(): PUT /metas/${meta.id}/abono`);
    return this.http
      .put<{ actual: number; objetivo: number }>(`${API_URL}/metas/${meta.id}/abono`, { valor })
      .pipe(
        map(({ actual, objetivo }) => ({
          ...meta,
          actual,
          objetivo,
          porcentaje: objetivo > 0 ? Math.min(100, Math.round((actual / objetivo) * 100)) : 0,
          cumplida: objetivo > 0 && actual >= objetivo,
        })),
        tap((editada) => this.reemplazar(editada)),
      );
  }

  eliminarMeta(id: number): Observable<unknown> {
    console.log(`[FinanceUp] metas.ts eliminarMeta(): DELETE /metas/${id}`);
    return this.http.delete(`${API_URL}/metas/${id}`).pipe(
      tap(() => this.metas.update((lista) => lista.filter((m) => m.id !== id))),
    );
  }

  private reemplazar(meta: Meta): void {
    this.metas.update((lista) => lista.map((m) => (m.id === meta.id ? meta : m)));
  }
}
