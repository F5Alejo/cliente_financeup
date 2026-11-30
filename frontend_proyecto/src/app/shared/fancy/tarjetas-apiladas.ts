import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  untracked,
  ViewEncapsulation,
} from '@angular/core';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { MovimientoService } from '../movimiento/movimiento.service';

/**
 * Tarjetas que se apilan (stacking-cards de Fancy). Cada hijo directo se queda
 * fijo bajo el encabezado y la siguiente tarjeta le pasa por encima y la tapa.
 * Ninguna cambia de tamaño: la de abajo solo se oscurece un poco mientras la
 * cubren (ScrollTrigger con scrub), para que se lea cuál va encima.
 * Solo en pantallas anchas y con movimiento permitido; en móvil van una debajo de
 * otra, como cualquier lista.
 *
 *   <app-tarjetas-apiladas><section>…</section><section>…</section></app-tarjetas-apiladas>
 */
@Component({
  selector: 'app-tarjetas-apiladas',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  template: `<ng-content />`,
  styles: `
    app-tarjetas-apiladas { display: block; }
    @media (min-width: 900px) and (min-height: 640px) {
      app-tarjetas-apiladas.ta--activo > * {
        position: sticky;
        top: calc(var(--alto-header, 76px) + var(--ta-i, 0) * 14px);
      }
    }
  `,
  host: { '[class.ta--activo]': 'movimiento.permitido()' },
})
export class TarjetasApiladasComponent {
  protected readonly movimiento = inject(MovimientoService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private medios?: gsap.MatchMedia;

  constructor() {
    gsap.registerPlugin(ScrollTrigger);
    let listo = false;
    afterNextRender(() => {
      listo = true;
      this.armar();
    });
    effect(() => {
      this.movimiento.permitido();
      if (listo) untracked(() => this.armar());
    });
    inject(DestroyRef).onDestroy(() => this.medios?.revert());
  }

  private armar(): void {
    this.medios?.revert();
    this.medios = undefined;
    const tarjetas = Array.from(this.host.children) as HTMLElement[];
    tarjetas.forEach((t, i) => t.style.setProperty('--ta-i', String(i)));
    if (!this.movimiento.permitido() || this.host.closest('.admin-ui')) return;
    this.medios = gsap.matchMedia();
    this.medios.add('(min-width: 900px) and (min-height: 640px)', () => {
      tarjetas.slice(0, -1).forEach((tarjeta, i) => {
        gsap.to(tarjeta, {
          filter: 'brightness(0.92)',
          ease: 'none',
          scrollTrigger: {
            trigger: tarjetas[i + 1],
            start: 'top bottom',
            end: () => `top ${tarjeta.getBoundingClientRect().top + 40}px`,
            scrub: true,
            invalidateOnRefresh: true,
          },
        });
      });
    });
  }
}
