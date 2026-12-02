import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';

import { API_URL } from './api';

/**
 * Textos de respaldo: los mismos que siembra `13_textos_educacion.sql`.
 * Si el MID no responde o falta una clave, la página muestra estos.
 */
export const TEXTOS_POR_DEFECTO: Readonly<Record<string, string>> = {
  'educacion.banda.titulo': 'Aprende a',
  'educacion.banda.palabras': 'ahorrar.\ninvertir.\npresupuestar.',
  'educacion.banda.palabras_lectura': 'ahorrar, invertir y presupuestar.',
  'educacion.banda.texto': 'Cursos cortos agrupados por escuela, que avanzas a tu ritmo y terminas con certificado.',
  'certificado.banda.texto': 'Completaste el curso. Tu certificado queda asociado a tu cuenta.',
  'certificado.diploma.encabezado': 'FinanceUp certifica que',
  'certificado.diploma.cuerpo': 'completó satisfactoriamente el curso',
};

/** Cambia cada {marcador} por su valor; los que no llegan se dejan como están. */
export function reemplazar(texto: string, valores: Record<string, string | number> = {}): string {
  return texto.replace(/\{(\w+)\}/g, (marca, nombre: string) =>
    nombre in valores ? String(valores[nombre]) : marca
  );
}

/**
 * Textos editables de Educación (GET /v1/textos/educacion, sin sesión).
 * Se piden una vez; mientras llegan, o si fallan, se usan los de respaldo.
 */
@Injectable({ providedIn: 'root' })
export class TextosEducacionService {
  private http = inject(HttpClient);
  private pedidos = false;
  private readonly textos = signal<Record<string, string>>({});

  /** Pide los textos al MID la primera vez; las siguientes no hace nada. */
  cargar(): void {
    if (this.pedidos) return;
    this.pedidos = true;
    this.http.get<Record<string, string> | null>(`${API_URL}/textos/educacion`).subscribe({
      next: (textos) => this.textos.set(textos ?? {}),
      error: () => (this.pedidos = false),
    });
  }

  /** Para que el admin vea su cambio sin recargar la página. */
  actualizar(clave: string, valor: string): void {
    this.textos.update((textos) => ({ ...textos, [clave]: valor }));
  }

  /** Lee la señal: la vista se actualiza sola cuando llegan los textos. */
  texto(clave: string, valores?: Record<string, string | number>): string {
    const guardado = this.textos()[clave]?.trim();
    return reemplazar(guardado || TEXTOS_POR_DEFECTO[clave] || '', valores);
  }

  /** Un texto de varias líneas como lista (las palabras que rotan). */
  lineas(clave: string): string[] {
    const lineas = this.texto(clave).split('\n').map((linea) => linea.trim()).filter(Boolean);
    return lineas.length ? lineas : TEXTOS_POR_DEFECTO[clave].split('\n');
  }
}
