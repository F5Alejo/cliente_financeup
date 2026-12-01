import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  viewChild,
} from '@angular/core';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { MovimientoService } from '../movimiento/movimiento.service';

let idRuta = 0;

/**
 * Texto en ruta (text-along-path de Fancy): el texto recorre una curva SVG mientras
 * el bloque cruza la pantalla (ScrollTrigger con scrub). Sin movimiento queda en
 * su posición final. La curva por defecto es la del logo: sube de izquierda a derecha.
 *
 *   <app-texto-en-ruta texto="el horizonte son tus datos" />
 */
@Component({
  selector: 'app-texto-en-ruta',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg [attr.viewBox]="caja()" role="img" [attr.aria-label]="texto()" preserveAspectRatio="xMidYMid meet">
      <path [id]="id" class="ruta__curva" [attr.d]="ruta()" />
      <text class="ruta__texto" aria-hidden="true">
        <textPath #camino [attr.href]="'#' + id" [attr.startOffset]="final() + '%'">{{ texto() }}</textPath>
      </text>
    </svg>
  `,
  styles: `
    :host { display: block; }
    svg { display: block; width: 100%; height: auto; overflow: visible; }
    .ruta__curva { fill: none; stroke: var(--ruta-linea, currentColor); stroke-opacity: 0.18; stroke-width: 1.5; stroke-dasharray: 2 8; stroke-linecap: round; }
    .ruta__texto {
      fill: currentColor;
      font-family: var(--font-display);
      font-size: var(--ruta-tamano, 34px);
      font-weight: 700;
      letter-spacing: -0.02em;
    }
  `,
})
export class TextoEnRutaComponent {
  texto = input.required<string>();
  ruta = input('M 10 210 C 220 210, 360 170, 520 110 S 860 20, 990 16');
  caja = input('0 0 1000 240');
  /** Posición final del inicio del texto sobre la curva, en %. */
  final = input(8);

  readonly id = `fu-ruta-${++idRuta}`;
  private readonly camino = viewChild<ElementRef<SVGTextPathElement>>('camino');
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly movimiento = inject(MovimientoService);
  private animacion?: gsap.core.Tween;

  constructor() {
    gsap.registerPlugin(ScrollTrigger);
    afterNextRender(() => {
      const camino = this.camino()?.nativeElement;
      if (!camino || !this.movimiento.permitido() || this.host.closest('.admin-ui')) return;
      this.animacion = gsap.fromTo(
        camino,
        { attr: { startOffset: '62%' } },
        {
          attr: { startOffset: `${this.final()}%` },
          ease: 'none',
          scrollTrigger: { trigger: this.host, start: 'top 95%', end: 'center 45%', scrub: 0.6 },
        },
      );
    });
    effect(() => {
      if (this.movimiento.permitido()) return;
      this.quitar();
    });
    inject(DestroyRef).onDestroy(() => this.quitar());
  }

  private quitar(): void {
    this.animacion?.scrollTrigger?.kill();
    this.animacion?.kill();
    this.animacion = undefined;
    this.camino()?.nativeElement.setAttribute('startOffset', `${this.final()}%`);
  }
}
