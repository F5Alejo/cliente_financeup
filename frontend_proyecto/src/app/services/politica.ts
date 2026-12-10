// GUÍA: SERVICE: pregunta al MID cuál versión de la política de datos está vigente (GET /politica/vigente).
import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';

import { API_URL } from './api';
import { VERSION_POLITICA, VIGENCIA_POLITICA } from '../shared/utils/politica';
import { parsearFecha } from '../shared/utils/fechas';

/** Lo que responde el MID. */
interface RespuestaPolitica {
  version: string;
  fecha_vigencia: string; // "2026-11-27"
  resumen: string;
}

/**
 * La versión vigente vive en la base de datos (tabla auth.version_politica).
 * Mientras llega la respuesta del MID (o si falla) se usa la versión escrita
 * en shared/utils/politica.ts, para que la página nunca quede sin versión.
 */
@Injectable({ providedIn: 'root' })
export class PoliticaService {
  private http = inject(HttpClient);
  private yaPedida = false;

  private readonly vigente = signal({ version: VERSION_POLITICA, vigencia: VIGENCIA_POLITICA, resumen: '' });

  /** "1.0", "1.1"… */
  readonly version = computed(() => this.vigente().version);
  /** "27 de noviembre de 2026" */
  readonly vigencia = computed(() => this.vigente().vigencia);
  /** Qué cambió en esta versión (puede venir vacío). */
  readonly resumen = computed(() => this.vigente().resumen);

  /** Pide la versión vigente al MID (una sola vez por visita a la app). */
  cargar(): void {
    if (this.yaPedida) return;
    this.yaPedida = true;

    this.http.get<RespuestaPolitica>(`${API_URL}/politica/vigente`).subscribe({
      next: (respuesta) =>
        this.vigente.set({
          version: respuesta.version,
          vigencia: parsearFecha(respuesta.fecha_vigencia).toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' }),
          resumen: respuesta.resumen ?? '',
        }),
      // Si falla se queda la versión de respaldo y se vuelve a intentar la próxima vez
      error: () => (this.yaPedida = false),
    });
  }
}
