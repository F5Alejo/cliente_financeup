import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { AlEntrarDirective } from '../movimiento/al-entrar.directive';
import { partir } from './texto-partido';

/**
 * Corte vertical (vertical-cut-reveal de Fancy): cada palabra o letra sube desde
 * detrás de una línea de corte al entrar en vista. Por palabra, el texto sigue
 * siendo texto normal; por letra, el lector recibe el texto completo oculto.
 *
 *   <h2><app-corte-vertical texto="Tu plata, en orden." /></h2>
 *   <app-corte-vertical texto="hoy mismo." [desde]="3" />   ← sigue el escalón de otra pieza
 */
@Component({
  selector: 'app-corte-vertical',
  changeDetection: ChangeDetectionStrategy.OnPush,
  hostDirectives: [AlEntrarDirective],
  template: `
    @if (por() === 'palabra') {
      @for (p of palabras(); track $index; let ultima = $last) {
        <span class="cv__mascara"><span class="cv__pieza" [style.--i]="p.i + desde()">{{ p.texto }}</span></span>{{ ultima ? '' : ' ' }}<ng-container />
      }
    } @else {
      <span class="visualmente-oculto">{{ texto() }}</span>
      <span aria-hidden="true">
        @for (p of palabras(); track $index; let ultima = $last) {
          <span class="cv__palabra">
            @for (l of p.letras; track $index) {
              <span class="cv__mascara"><span class="cv__pieza" [style.--i]="l.i + desde()">{{ l.c }}</span></span>
            }
          </span>{{ ultima ? '' : ' ' }}<ng-container />
        }
      </span>
    }
  `,
  styles: `
    :host { display: inline; }
    .cv__palabra { display: inline-block; white-space: nowrap; }
    /* El corte deja aire para tildes y descendentes sin mover la línea. */
    .cv__mascara {
      display: inline-block;
      overflow: clip;
      overflow-clip-margin: 0.08em;
      padding-block: 0.12em;
      margin-block: -0.12em;
      vertical-align: top;
    }
    .cv__pieza { display: inline-block; }
    @media (prefers-reduced-motion: no-preference) {
      :host(.por-entrar) .cv__pieza { translate: 0 110%; }
      :host(.con-entrada) .cv__pieza {
        animation: cv-sube var(--cv-duracion, 760ms) var(--ease-sube) backwards;
        animation-delay: calc(var(--i, 0) * var(--cv-escalon, 70ms));
      }
    }
    @keyframes cv-sube { from { translate: 0 110%; } }
  `,
})
export class CorteVerticalComponent {
  texto = input.required<string>();
  por = input<'palabra' | 'letra'>('palabra');
  /** Desfase del escalón, para encadenar con otra pieza. */
  desde = input(0);

  readonly palabras = computed(() => partir(this.texto()));
}
