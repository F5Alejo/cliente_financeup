import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { grafemas } from './texto-partido';

/**
 * Cambio con el scroll (scroll-and-swap de Fancy): cada dígito es una tira de 0 a
 * su valor que rueda mientras el bloque cruza la pantalla, como un contador. Los
 * caracteres que no son dígitos quedan fijos. Usa scroll-driven animations de CSS;
 * donde no existen, o sin movimiento, se ve el número final.
 *
 *   <app-cambio-scroll texto="02" />
 */
@Component({
  selector: 'app-cambio-scroll',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="visualmente-oculto">{{ texto() }}</span>
    <span class="cs" aria-hidden="true">
      @for (c of caracteres(); track $index) {
        @if (c.tira) {
          <span class="cs__columna">
            <span class="cs__tira" [style.--pasos]="c.tira.length - 1">
              @for (d of c.tira; track $index) {
                <span>{{ d }}</span>
              }
            </span>
          </span>
        } @else {
          <span>{{ c.c }}</span>
        }
      }
    </span>
  `,
  styles: `
    :host { display: inline-block; }
    .cs { display: inline-flex; font-variant-numeric: tabular-nums; }
    .cs__columna {
      display: inline-block;
      height: 1lh;
      overflow: clip;
    }
    .cs__tira {
      display: flex;
      flex-direction: column;
      translate: 0 calc(var(--pasos) * -1lh);
    }
    @supports (animation-timeline: view()) {
      @media (prefers-reduced-motion: no-preference) {
        :host-context(html:not(.sin-movimiento)) .cs__tira {
          animation: cs-rueda linear both;
          animation-timeline: view();
          animation-range: entry 10% cover 45%;
        }
      }
    }
    @keyframes cs-rueda { from { translate: 0 0; } }
  `,
})
export class CambioScrollComponent {
  texto = input.required<string>();

  readonly caracteres = computed(() =>
    grafemas(this.texto()).map((c) => {
      const n = /^\d$/.test(c) ? Number(c) : null;
      // Un dígito 0 da una vuelta completa para que también se mueva.
      const tira = n === null ? null : n === 0 ? ['9', '0'] : Array.from({ length: n + 1 }, (_, i) => String(i));
      return { c, tira };
    }),
  );
}
