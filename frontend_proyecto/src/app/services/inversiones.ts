// GUÍA: SERVICE: habla con el MID por las inversiones (/inversiones) y guarda la lista.
import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';

import { API_URL, mensajeDeError } from './api';
import { AuthService } from './auth';

/** Valor del portafolio al cierre de un mes. */
export interface PuntoPortafolio {
  /** Mes corto: 'jun'. */
  etiqueta: string;
  valor: number;
}

export interface Inversion {
  id: number;
  nombre: string;
  monto: number;
  rendimiento: number;
  riesgo: 'Bajo' | 'Medio' | 'Alto';
  duracion: string;
}

export type NuevaInversion = Omit<Inversion, 'id'>;

/** Un punto del historial guardado en el backend (tabla historial_inversion). */
interface PuntoHistorial {
  fecha: string;
  valor: number;
}

/** Lo que responde GET /inversiones/usuario/:id. */
interface RespuestaInversiones {
  inversiones: Inversion[] | null;
  grafica: PuntoHistorial[] | null;
}

/**
 * Inversiones del usuario de la sesión, guardadas en el backend.
 * Lee con GET /inversiones/usuario/:id; crea, edita y borra con
 * /inversiones (el MID saca el dueño del token).
 */
@Injectable({ providedIn: 'root' })
export class InversionesService {
  private http = inject(HttpClient);
  private auth = inject(AuthService);

  readonly inversiones = signal<Inversion[]>([]);
  /** Valor del portafolio en cada fecha guardada, de la más vieja a la más nueva. */
  readonly grafica = signal<PuntoHistorial[]>([]);
  readonly cargando = signal(false);
  readonly error = signal('');

  /** Valor de hoy: lo invertido más lo que ha rendido. */
  readonly valorActual = computed(() => this.inversiones().reduce((s, i) => s + i.monto + i.rendimiento, 0));

  /** Trae las inversiones y su historial del usuario que inició sesión. */
  cargar(): void {
    const id = this.auth.obtenerUsuario()?.id;
    if (!id) return;
    this.cargando.set(true);
    this.error.set('');

    this.http.get<RespuestaInversiones>(`${API_URL}/inversiones/usuario/${id}`).subscribe({
      next: (datos) => {
        this.inversiones.set(datos.inversiones ?? []);
        this.grafica.set(datos.grafica ?? []);
        this.cargando.set(false);
      },
      error: (error) => {
        this.error.set(mensajeDeError(error));
        this.cargando.set(false);
      },
    });
  }

  /**
   * Valor del portafolio al cierre de cada uno de los últimos `meses` meses
   * (el último es el mes en curso), sacado del historial guardado.
   * Un mes sin registro toma el último valor anterior. Sin historial, lista vacía.
   */
  historial(meses = 6, hoy = new Date()): PuntoPortafolio[] {
    const puntos = this.grafica();
    if (puntos.length === 0) return [];

    const n = Math.min(Math.max(meses, 2), 12);
    const lista: PuntoPortafolio[] = [];
    for (let atras = n - 1; atras >= 0; atras--) {
      const inicio = new Date(hoy.getFullYear(), hoy.getMonth() - atras, 1);
      const clave = `${inicio.getFullYear()}-${String(inicio.getMonth() + 1).padStart(2, '0')}-99`;
      const anteriores = puntos.filter((p) => p.fecha <= clave);
      lista.push({
        etiqueta: inicio.toLocaleDateString('es-CO', { month: 'short' }).replace('.', ''),
        valor: anteriores.length ? anteriores[anteriores.length - 1].valor : 0,
      });
    }
    return lista;
  }

  agregarInversion(datos: NuevaInversion): Observable<Inversion> {
    return this.http.post<Inversion>(`${API_URL}/inversiones`, datos).pipe(
      tap((nueva) => {
        this.inversiones.update((lista) => [...lista, nueva]);
        this.actualizarGrafica(); // el MID guardó un punto nuevo en el historial
      }),
    );
  }

  /** El PUT reemplaza la inversión entera: hay que mandar todos sus datos. */
  editarInversion(id: number, datos: NuevaInversion): Observable<Inversion> {
    return this.http.put<Inversion>(`${API_URL}/inversiones/${id}`, datos).pipe(
      tap((editada) => {
        this.inversiones.update((lista) => lista.map((i) => (i.id === id ? editada : i)));
        this.actualizarGrafica();
      }),
    );
  }

  eliminarInversion(id: number): Observable<unknown> {
    return this.http.delete(`${API_URL}/inversiones/${id}`).pipe(
      tap(() => {
        this.inversiones.update((lista) => lista.filter((i) => i.id !== id));
        this.actualizarGrafica(); // la inversión borrada ya no suma en la gráfica
      }),
    );
  }

  /** Vuelve a pedir solo los puntos de la gráfica, sin mostrar "cargando". */
  private actualizarGrafica(): void {
    const id = this.auth.obtenerUsuario()?.id;
    if (!id) return;
    this.http.get<RespuestaInversiones>(`${API_URL}/inversiones/usuario/${id}`).subscribe({
      next: (datos) => this.grafica.set(datos.grafica ?? []),
      error: () => {}, // si falla, la gráfica se queda como estaba; la lista ya se actualizó
    });
  }
}
