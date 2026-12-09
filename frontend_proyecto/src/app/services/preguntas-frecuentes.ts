import { HttpClient } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';

import { API_URL, mensajeDeError } from './api';

/** Pregunta frecuente como la manda GET /preguntas-frecuentes. */
export interface PreguntaFrecuente {
  id: number;
  categoria: string;
  pregunta: string;
  respuesta: string;
  lecturaMin: number;
}

/** Preguntas frecuentes del centro de ayuda y la línea de ayuda (tabla soporte.pregunta_frecuente). */
@Injectable({ providedIn: 'root' })
export class PreguntasFrecuentesService {
  private http = inject(HttpClient);

  readonly preguntas = signal<PreguntaFrecuente[]>([]);
  readonly cargando = signal(false);
  readonly error = signal('');

  /** Pide las preguntas al MID. Si ya están cargadas no vuelve a pedirlas. */
  cargar(): void {
    if (this.preguntas().length > 0 || this.cargando()) return;

    console.log('[FinanceUp] GET /preguntas-frecuentes');
    this.cargando.set(true);
    this.error.set('');

    this.http.get<PreguntaFrecuente[] | null>(`${API_URL}/preguntas-frecuentes`).subscribe({
      next: (preguntas) => {
        this.preguntas.set(preguntas ?? []);
        this.cargando.set(false);
      },
      error: (error) => {
        this.error.set(mensajeDeError(error));
        this.cargando.set(false);
      },
    });
  }
}
