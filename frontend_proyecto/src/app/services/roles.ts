import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { forkJoin, map, Observable, of, switchMap, tap } from 'rxjs';

import { API_URL, mensajeDeError } from './api';

export interface AccionPermiso {
  id: string;
  etiqueta: string;
}

export interface ModuloPermisos {
  id: string;
  nombre: string;
  acciones: AccionPermiso[];
}

/** Un rol como lo devuelve GET /admin/roles. */
export interface RolAdmin {
  id: number;
  nombre: string;
  descripcion: string;
  /** Identificadores con el formato "modulo.accion", por ejemplo "usuarios.ver". */
  permisos: string[];
  /** Cuántos usuarios tienen este rol. */
  usuarios: number;
  /** Los roles de sistema no se pueden eliminar ni renombrar. */
  sistema: boolean;
  /** El rol bloqueado conserva todos los permisos y no se puede editar (evita quedarse sin acceso). */
  bloqueado: boolean;
}

interface RespuestaRol {
  id: number;
  mensaje: string;
}

export const NOMBRE_ROL_MIN_CARACTERES = 3;

/**
 * Roles y permisos del panel. Todo se guarda en el MID (tablas auth.rol, auth.permiso y auth.rol_permiso).
 * El MID valida y registra cada cambio en la auditoría.
 */
@Injectable({ providedIn: 'root' })
export class RolesService {
  private http = inject(HttpClient);

  readonly modulos = signal<ModuloPermisos[]>([]);
  readonly roles = signal<RolAdmin[]>([]);
  readonly cargando = signal(false);
  readonly error = signal('');

  readonly todosLosPermisos = computed(() => this.modulos().flatMap((m) => m.acciones.map((a) => `${m.id}.${a.id}`)));

  /** Trae los permisos y los roles mostrando el estado de carga. */
  cargar(): void {
    this.cargando.set(true);
    this.error.set('');

    this.recargar().subscribe({
      next: () => this.cargando.set(false),
      error: (error) => {
        this.error.set(mensajeDeError(error));
        this.cargando.set(false);
      },
    });
  }

  obtener(id: number): RolAdmin | undefined {
    return this.roles().find((r) => r.id === id);
  }

  /** Crea el rol y, si se eligió uno de base, le copia sus permisos. Devuelve el id nuevo. */
  crear(nombre: string, descripcion: string, copiarDe?: number): Observable<number> {
    const base = copiarDe ? this.obtener(copiarDe) : undefined;

    return this.http.post<RespuestaRol>(`${API_URL}/admin/roles`, { nombre: nombre.trim(), descripcion: descripcion.trim() }).pipe(
      switchMap(({ id }) => (base?.permisos.length ? this.enviarPermisos(id, base.permisos) : of(id))),
      switchMap((id) => this.recargar().pipe(map(() => id)))
    );
  }

  editar(id: number, nombre: string, descripcion: string): Observable<void> {
    return this.http
      .put<RespuestaRol>(`${API_URL}/admin/roles/${id}`, { nombre: nombre.trim(), descripcion: descripcion.trim() })
      .pipe(switchMap(() => this.recargar()));
  }

  guardarPermisos(id: number, permisos: string[]): Observable<void> {
    return this.enviarPermisos(id, permisos).pipe(switchMap(() => this.recargar()));
  }

  /** Crea "Nombre (copia)" con los mismos permisos. Devuelve el id nuevo. */
  duplicar(rol: RolAdmin): Observable<number> {
    let nombre = `${rol.nombre} (copia)`;
    for (let n = 2; this.nombreEnUso(nombre); n++) {
      nombre = `${rol.nombre} (copia ${n})`;
    }
    return this.crear(nombre, rol.descripcion, rol.id);
  }

  /** El MID no borra el rol: lo deja inactivo. Falla si es de sistema o tiene usuarios. */
  eliminar(id: number): Observable<void> {
    return this.http.delete<RespuestaRol>(`${API_URL}/admin/roles/${id}`).pipe(switchMap(() => this.recargar()));
  }

  /** Revisión rápida antes de llamar al MID (el MID vuelve a validar). */
  validarNombre(nombre: string, excluirId?: number): string | null {
    const limpio = nombre.trim();
    if (limpio.length < NOMBRE_ROL_MIN_CARACTERES) {
      return `El nombre debe tener mínimo ${NOMBRE_ROL_MIN_CARACTERES} caracteres.`;
    }
    return this.nombreEnUso(limpio, excluirId) ? 'Ya existe un rol con ese nombre.' : null;
  }

  private recargar(): Observable<void> {
    return forkJoin({
      modulos: this.http.get<ModuloPermisos[] | null>(`${API_URL}/admin/permisos`),
      roles: this.http.get<RolAdmin[] | null>(`${API_URL}/admin/roles`),
    }).pipe(
      tap(({ modulos, roles }) => {
        this.modulos.set(modulos ?? []);
        this.roles.set((roles ?? []).map((r) => ({ ...r, permisos: r.permisos ?? [] })));
      }),
      map(() => undefined)
    );
  }

  private enviarPermisos(id: number, permisos: string[]): Observable<number> {
    return this.http.put<RespuestaRol>(`${API_URL}/admin/roles/${id}/permisos`, { permisos }).pipe(map(() => id));
  }

  private nombreEnUso(nombre: string, excluirId?: number): boolean {
    return this.roles().some((r) => r.id !== excluirId && r.nombre.toLowerCase() === nombre.trim().toLowerCase());
  }
}
