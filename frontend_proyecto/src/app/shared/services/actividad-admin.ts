import { HttpClient } from '@angular/common/http';
import { Injectable, Injector, inject, signal } from '@angular/core';
import { AuthService } from '../../services/auth';
import { API_URL, mensajeDeError } from '../../services/api';

export type ModuloAdmin =
  | 'Usuarios'
  | 'Finanzas'
  | 'Inversiones'
  | 'Metas'
  | 'Educación'
  | 'Alianzas'
  | 'PQR'
  | 'Roles'
  | 'Reportes'
  | 'Seguridad'
  | 'Configuración';

export type ResultadoAuditoria = 'Exitoso' | 'Fallido' | 'Denegado';

export interface EventoAdmin {
  id: number | string;
  fecha: string;
  modulo: ModuloAdmin;
  titulo: string;
  detalle?: string;
  admin: string;
  afectado?: string;
  /** Vacía cuando el evento no guarda IP (solo los de inicio de sesión la tienen). */
  ip: string;
  resultado: ResultadoAuditoria;
}

interface OpcionesEvento {
  afectado?: string;
  resultado?: ResultadoAuditoria;
}

/**
 * Bitácora del panel: la trae el MID (GET /v1/admin/actividad, que junta registro_actividad
 * y auditoria_login). Lo que el admin hace en pantallas que aún no guardan en el MID
 * se anota aquí mismo y se pierde al recargar.
 */
@Injectable({ providedIn: 'root' })
export class ActividadAdminService {
  private http = inject(HttpClient);
  private injector = inject(Injector);
  private siguienteId = 1;

  /** Eventos anotados en esta sesión (no vienen del MID). */
  private readonly locales = signal<EventoAdmin[]>([]);
  private readonly delServidor = signal<EventoAdmin[]>([]);

  readonly cargando = signal(false);
  readonly error = signal('');

  /** Lo anotado en la sesión va primero: es lo más reciente. */
  eventos(): EventoAdmin[] {
    return [...this.locales(), ...this.delServidor()];
  }

  cargar(): void {
    this.cargando.set(true);
    this.error.set('');

    this.http.get<EventoAdmin[]>(`${API_URL}/admin/actividad`).subscribe({
      next: (lista) => {
        this.delServidor.set(lista ?? []);
        this.cargando.set(false);
      },
      error: (error) => {
        this.error.set(mensajeDeError(error));
        this.cargando.set(false);
      },
    });
  }

  registrar(modulo: ModuloAdmin, titulo: string, detalle?: string, opciones: OpcionesEvento = {}): void {
    // Se resuelve al momento de registrar para evitar una dependencia circular con AuthService.
    const usuario = this.injector.get(AuthService).obtenerUsuario();
    const admin = usuario ? `${usuario.nombre} ${usuario.apellido ?? ''}`.trim() : 'Administrador';

    this.locales.update((lista) => [
      {
        id: `local-${this.siguienteId++}`,
        fecha: new Date().toISOString(),
        modulo,
        titulo,
        detalle,
        admin,
        afectado: opciones.afectado,
        ip: '',
        resultado: opciones.resultado ?? 'Exitoso',
      },
      ...lista,
    ]);
  }
}
