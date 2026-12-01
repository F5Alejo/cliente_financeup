import { DOCUMENT, inject } from '@angular/core';

/**
 * Base del kit Fancy (efectos de texto inspirados en Fancy Components, MIT, rehechos
 * en Angular). Parte un texto en palabras y letras sin romper los grafemas
 * (tildes, ñ, emojis) y numera cada letra en orden global para escalonar con `--i`.
 *
 * Regla de accesibilidad del kit:
 *  - Partido por palabras, el texto queda tal cual (los espacios son texto real).
 *  - Partido por letras, las letras llevan `aria-hidden` y un `.visualmente-oculto`
 *    tiene el texto completo, para que el lector no deletree.
 */
export interface Letra {
  c: string;
  i: number;
}

export interface PalabraPartida {
  texto: string;
  /** Índice de la palabra. */
  i: number;
  letras: Letra[];
}

const segmentador =
  typeof Intl !== 'undefined' && 'Segmenter' in Intl
    ? new Intl.Segmenter('es', { granularity: 'grapheme' })
    : null;

export function grafemas(texto: string): string[] {
  return segmentador ? Array.from(segmentador.segment(texto), (s) => s.segment) : Array.from(texto);
}

export function partir(texto: string): PalabraPartida[] {
  let n = 0;
  return texto
    .split(/\s+/)
    .filter(Boolean)
    .map((palabra, i) => ({
      texto: palabra,
      i,
      letras: grafemas(palabra).map((c) => ({ c, i: n++ })),
    }));
}

/** Total de letras (sin espacios) de un texto ya partido. */
export function totalLetras(palabras: readonly PalabraPartida[]): number {
  return palabras.reduce((s, p) => s + p.letras.length, 0);
}

/** Puntero fino que puede pasar por encima: los efectos de cursor solo corren aquí. */
export function punteroFino(): MediaQueryList | undefined {
  return inject(DOCUMENT).defaultView?.matchMedia?.('(hover: hover) and (pointer: fine)');
}

/** Elemento que dispara un efecto de hover: el enlace o botón que contiene la pieza, o la pieza. */
export function disparador(host: HTMLElement): HTMLElement {
  return host.closest<HTMLElement>('a, button, [role="button"]') ?? host;
}
