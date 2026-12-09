// GUÍA: animación de la pastilla que se desliza en los filtros (Todo / Ingresos / Gastos).
import { afterNextRender, DestroyRef, Directive, ElementRef, inject } from '@angular/core';

/**
 * Control segmentado con pastilla que se desliza (underline-to-background de Fancy):
 * va sobre el `role="group"` de `.segmentos`. Lee el botón con `aria-pressed="true"`
 * y fija `--seg-x` y `--seg-w` (px) en el grupo; un `::before` del grupo (en
 * `finanzas-pagina.css`) se mueve hasta ahí. Recalcula cuando cambia el botón
 * presionado o el tamaño. El estado sigue en `aria-pressed`: la pastilla es solo
 * el dibujo, y la pausa global o el movimiento reducido le quitan la transición.
 *
 *   <div class="segmentos" role="group" aria-label="…" appSegmentoDeslizante>…</div>
 */
@Directive({ selector: '[appSegmentoDeslizante]' })
export class SegmentoDeslizanteDirective {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  constructor() {
    let cambios: MutationObserver | undefined;
    let medidor: ResizeObserver | undefined;

    const medir = () => {
      const activo = this.host.querySelector<HTMLElement>('[aria-pressed="true"]');
      this.host.style.setProperty('--seg-x', `${activo?.offsetLeft ?? 0}px`);
      this.host.style.setProperty('--seg-w', `${activo?.offsetWidth ?? 0}px`);
    };

    afterNextRender(() => {
      medir();
      // Se vuelve a medir un cuadro después (la fuente ya ajustó los anchos) y solo
      // entonces llega la clase: la pastilla no viaja desde 0 al cargar.
      requestAnimationFrame(() => {
        medir();
        this.host.classList.add('segmentos--deslizante');
      });
      cambios = new MutationObserver(medir);
      cambios.observe(this.host, { subtree: true, childList: true, attributeFilter: ['aria-pressed'] });
      if (typeof ResizeObserver === 'function') {
        medidor = new ResizeObserver(medir);
        medidor.observe(this.host);
      }
    });

    inject(DestroyRef).onDestroy(() => {
      cambios?.disconnect();
      medidor?.disconnect();
    });
  }
}
