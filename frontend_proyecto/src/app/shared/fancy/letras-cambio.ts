import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  input,
  signal,
} from '@angular/core';
import { MovimientoService } from '../movimiento/movimiento.service';
import { disparador, partir, punteroFino } from './texto-partido';

/**
 * Letras que cambian al pasar el cursor por el enlace o botón que las contiene
 * (letter-swap, random-letter-swap y letter-3d-swap de Fancy):
 *  - `vertical`: cada letra sube y la reemplaza su copia, en orden.
 *  - `aleatorio`: lo mismo, en un orden al azar.
 *  - `3d`: cada letra gira como la cara de un cubo.
 * Solo con puntero fino y movimiento permitido; nunca dentro del Admin.
 *
 *   <a routerLink="/educacion"><app-letras-cambio texto="Educación" /></a>
 */
@Component({
  selector: 'app-letras-cambio',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class.lc--activo]': 'activo()',
    '[class]': "'lc--' + modo()",
  },
  template: `
    <span class="visualmente-oculto">{{ texto() }}</span>
    <span aria-hidden="true">
      @for (p of palabras(); track $index; let ultima = $last) {
        <span class="lc__palabra">
          @for (l of p.letras; track $index) {
            <span class="lc__letra" [attr.data-l]="l.c" [style.--i]="orden()[l.i]">{{ l.c }}</span>
          }
        </span>{{ ultima ? '' : ' ' }}<ng-container />
      }
    </span>
  `,
  styles: `
    :host { display: inline-block; }
    .lc__palabra { display: inline-block; white-space: nowrap; }
    .lc__letra { display: inline-block; position: relative; }

    /* vertical y aleatorio: la copia espera debajo y sube a su lugar */
    :host(.lc--vertical) .lc__palabra,
    :host(.lc--aleatorio) .lc__palabra {
      overflow: clip;
      overflow-clip-margin: 0.05em;
      line-height: 1.25;
      vertical-align: bottom;
    }
    :host(.lc--vertical) .lc__letra,
    :host(.lc--aleatorio) .lc__letra { text-shadow: 0 1.25em currentColor; }

    /* 3d: la copia es la cara de abajo de un cubo */
    :host(.lc--3d) { perspective: 600px; }
    :host(.lc--3d) .lc__letra {
      transform-style: preserve-3d;
      transform-origin: 50% 50% -0.5em;
    }
    :host(.lc--3d) .lc__letra::after {
      content: attr(data-l);
      position: absolute;
      inset: 0;
      transform: rotateX(-90deg);
      transform-origin: 50% 50% -0.5em;
      backface-visibility: hidden;
    }

    @media (prefers-reduced-motion: no-preference) {
      .lc__letra {
        transition: translate 380ms var(--ease-sube), transform 520ms var(--ease-sube);
        transition-delay: calc(var(--i, 0) * 22ms);
      }
      :host(.lc--activo.lc--vertical) .lc__letra,
      :host(.lc--activo.lc--aleatorio) .lc__letra { translate: 0 -1.25em; }
      :host(.lc--activo.lc--3d) .lc__letra { transform: rotateX(90deg); }
    }
  `,
})
export class LetrasCambioComponent {
  texto = input.required<string>();
  modo = input<'vertical' | 'aleatorio' | '3d'>('vertical');

  readonly activo = signal(false);
  readonly palabras = computed(() => partir(this.texto()));
  /** Orden del escalón: en `aleatorio` se baraja una vez por texto. */
  readonly orden = computed(() => {
    const total = this.palabras().reduce((s, p) => s + p.letras.length, 0);
    const orden = Array.from({ length: total }, (_, i) => i);
    if (this.modo() === 'aleatorio') {
      for (let i = total - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [orden[i], orden[j]] = [orden[j], orden[i]];
      }
    }
    return orden;
  });

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly movimiento = inject(MovimientoService);
  private readonly fino = punteroFino();

  constructor() {
    const entrar = (e: PointerEvent) => {
      if (e.pointerType === 'touch' || !this.fino?.matches || !this.movimiento.permitido()) return;
      this.activo.set(true);
    };
    const salir = () => this.activo.set(false);
    let objetivo: HTMLElement | undefined;
    afterNextRender(() => {
      if (this.host.closest('.admin-ui')) return;
      objetivo = disparador(this.host);
      objetivo.addEventListener('pointerenter', entrar);
      objetivo.addEventListener('pointerleave', salir);
    });
    inject(DestroyRef).onDestroy(() => {
      objetivo?.removeEventListener('pointerenter', entrar);
      objetivo?.removeEventListener('pointerleave', salir);
    });
  }
}
