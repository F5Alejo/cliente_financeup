import { afterNextRender, DestroyRef, Directive, DOCUMENT, effect, ElementRef, inject, input } from '@angular/core';
import { MovimientoService } from '../movimiento/movimiento.service';
import { punteroFino } from './texto-partido';

/**
 * Parallax con el puntero (parallax-floating de Fancy): los hijos con
 * `data-profundidad` se mueven un poco hacia el cursor, más cuanto más profundos.
 * Usa la propiedad `translate`, que se suma a cualquier `transform` del hijo.
 * Solo con puntero fino y movimiento permitido; al salir, todo vuelve a su lugar.
 *
 *   <div appParallaxPuntero><article data-profundidad="0.6">…</article></div>
 */
@Directive({ selector: '[appParallaxPuntero]' })
export class ParallaxPunteroDirective {
  /** Desplazamiento máximo en px para profundidad 1. */
  alcance = input(18, { alias: 'appParallaxPuntero', transform: (v: unknown) => Number(v) || 18 });

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly movimiento = inject(MovimientoService);
  private readonly ventana = inject(DOCUMENT).defaultView;
  private readonly fino = punteroFino();
  private cuadro = 0;

  constructor() {
    const capas = () => Array.from(this.host.querySelectorAll<HTMLElement>('[data-profundidad]'));
    const soltar = () => {
      for (const c of capas()) {
        c.style.transition = 'translate 700ms var(--ease-sube)';
        c.style.translate = '';
      }
    };
    const mover = (e: PointerEvent) => {
      if (e.pointerType === 'touch' || !this.fino?.matches || !this.movimiento.permitido()) return;
      if (this.cuadro) return;
      this.cuadro = this.ventana?.requestAnimationFrame(() => {
        this.cuadro = 0;
        const r = this.host.getBoundingClientRect();
        const dx = (e.clientX - r.left) / r.width - 0.5;
        const dy = (e.clientY - r.top) / r.height - 0.5;
        const alcance = this.alcance();
        for (const c of capas()) {
          const p = Number(c.dataset['profundidad']) || 0;
          c.style.transition = 'translate 240ms linear';
          c.style.translate = `${(dx * alcance * p).toFixed(1)}px ${(dy * alcance * p).toFixed(1)}px`;
        }
      }) ?? 0;
    };
    afterNextRender(() => {
      if (this.host.closest('.admin-ui')) return;
      this.host.addEventListener('pointermove', mover);
      this.host.addEventListener('pointerleave', soltar);
    });
    effect(() => {
      if (!this.movimiento.permitido()) soltar();
    });
    inject(DestroyRef).onDestroy(() => {
      this.host.removeEventListener('pointermove', mover);
      this.host.removeEventListener('pointerleave', soltar);
      if (this.cuadro) this.ventana?.cancelAnimationFrame(this.cuadro);
    });
  }
}
