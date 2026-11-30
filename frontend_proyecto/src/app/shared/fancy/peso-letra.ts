import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { partir } from './texto-partido';

/**
 * Peso por letra al pasar el cursor (variable-font-hover-by-letter de Fancy): la
 * letra bajo el cursor sube al peso máximo y sus vecinas a la mitad. Solo CSS,
 * solo con hover real y movimiento permitido.
 *
 *   <h2><app-peso-letra texto="Empieza hoy." /></h2>
 */
@Component({
  selector: 'app-peso-letra',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[style.--pl-base]': 'pesoBase()', '[style.--pl-max]': 'pesoMax()' },
  template: `
    <span class="visualmente-oculto">{{ texto() }}</span>
    <span aria-hidden="true">
      @for (p of palabras(); track $index; let ultima = $last) {
        <span class="pl__palabra">
          @for (l of p.letras; track $index) {
            <span class="pl__letra">{{ l.c }}</span>
          }
        </span>{{ ultima ? '' : ' ' }}<ng-container />
      }
    </span>
  `,
  styles: `
    :host { display: inline; }
    .pl__palabra { display: inline-block; white-space: nowrap; }
    .pl__letra {
      display: inline-block;
      font-variation-settings: 'wght' var(--pl-base);
    }
    @media (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference) {
      :host-context(html:not(.sin-movimiento)) .pl__letra {
        transition: font-variation-settings 260ms var(--ease-sube);
      }
      :host-context(html:not(.sin-movimiento)) .pl__letra:hover {
        font-variation-settings: 'wght' var(--pl-max);
      }
      :host-context(html:not(.sin-movimiento)) .pl__letra:hover + .pl__letra,
      :host-context(html:not(.sin-movimiento)) .pl__letra:has(+ .pl__letra:hover) {
        font-variation-settings: 'wght' calc((var(--pl-base) + var(--pl-max)) / 2);
      }
    }
  `,
})
export class PesoLetraComponent {
  texto = input.required<string>();
  pesoBase = input(500);
  pesoMax = input(800);

  readonly palabras = computed(() => partir(this.texto()));
}
