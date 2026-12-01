import { Directive, input } from '@angular/core';

/**
 * Flotar (float de Fancy): el elemento sube y baja unos px, despacio. Para no
 * volverse un bucle eterno da tres vaivenes y se queda quieto; se detiene con la
 * pausa global y no corre con movimiento reducido. Estilos en `styles.css` (`.flotar`).
 *
 *   <span class="chip" appFlotar [retraso]="0.4">Ahorro +12 %</span>
 */
@Directive({
  selector: '[appFlotar]',
  host: {
    class: 'flotar',
    '[style.--flotar-retraso]': "retraso() + 's'",
    '[style.--flotar-alto]': "alto() + 'px'",
  },
})
export class FlotarDirective {
  /** Segundos de espera antes de empezar, para desfasar varios elementos. */
  retraso = input(0);
  /** Recorrido en px. */
  alto = input(6);
}
