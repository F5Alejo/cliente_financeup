import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  signal,
} from '@angular/core';
import { gsap } from 'gsap';
import { MovimientoService } from '../movimiento/movimiento.service';
import { punteroFino } from './texto-partido';

/**
 * Línea elástica (elastic-line de Fancy): un separador que se curva hacia el cursor
 * cuando pasa cerca y, al alejarse, vuelve a su sitio con un rebote elástico. Es
 * decorativa (`aria-hidden`). Solo con puntero fino y movimiento permitido.
 *
 *   <app-linea-elastica />
 */
@Component({
  selector: 'app-linea-elastica',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true' },
  template: `
    <svg [attr.viewBox]="'0 0 ' + ancho() + ' 80'" preserveAspectRatio="none">
      <path [attr.d]="ruta()" />
    </svg>
  `,
  styles: `
    :host { display: block; height: 80px; margin-block: -40px; position: relative; z-index: 1; }
    svg { display: block; width: 100%; height: 100%; overflow: visible; }
    path { fill: none; stroke: var(--linea-color, var(--borde, rgba(0, 0, 0, 0.12))); stroke-width: 1px; vector-effect: non-scaling-stroke; }
  `,
})
export class LineaElasticaComponent {
  readonly ancho = signal(1000);
  readonly ruta = signal('M 0 40 Q 500 40 1000 40');

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly movimiento = inject(MovimientoService);
  private readonly fino = punteroFino();
  private readonly punto = { x: 500, y: 40 };
  private rebote?: gsap.core.Tween;

  constructor() {
    const dibujar = () => {
      const w = this.ancho();
      this.ruta.set(`M 0 40 Q ${this.punto.x.toFixed(1)} ${this.punto.y.toFixed(1)} ${w} 40`);
    };
    const mover = (e: PointerEvent) => {
      if (e.pointerType === 'touch' || !this.fino?.matches || !this.movimiento.permitido()) return;
      const r = this.host.getBoundingClientRect();
      this.rebote?.kill();
      this.punto.x = ((e.clientX - r.left) / r.width) * this.ancho();
      // El control cuadrático llega al doble: la curva toca al cursor a mitad de camino.
      this.punto.y = 40 + Math.max(-36, Math.min(36, e.clientY - r.top - 40)) * 2;
      dibujar();
    };
    const soltar = () => {
      this.rebote?.kill();
      if (!this.movimiento.permitido()) {
        this.punto.y = 40;
        return dibujar();
      }
      this.rebote = gsap.to(this.punto, { y: 40, duration: 1.1, ease: 'elastic.out(1, 0.3)', onUpdate: dibujar });
    };
    let medidor: ResizeObserver | undefined;
    afterNextRender(() => {
      if (this.host.closest('.admin-ui')) return;
      if (typeof ResizeObserver === 'function') {
        medidor = new ResizeObserver(([e]) => {
          this.ancho.set(Math.max(1, Math.round(e.contentRect.width)));
          this.punto.x = this.ancho() / 2;
          dibujar();
        });
        medidor.observe(this.host);
      }
      this.host.addEventListener('pointermove', mover);
      this.host.addEventListener('pointerleave', soltar);
    });
    inject(DestroyRef).onDestroy(() => {
      medidor?.disconnect();
      this.rebote?.kill();
      this.host.removeEventListener('pointermove', mover);
      this.host.removeEventListener('pointerleave', soltar);
    });
  }
}
