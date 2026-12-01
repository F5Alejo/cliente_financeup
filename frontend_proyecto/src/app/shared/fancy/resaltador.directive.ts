import { Directive, input } from '@angular/core';
import { AlEntrarDirective } from '../movimiento/al-entrar.directive';

/**
 * Resaltador (text-highlighter de Fancy): un trazo de marcador lima que se pinta
 * detrás del texto, de izquierda a derecha o al revés, y respeta los saltos de línea.
 *  - `entrar`: se pinta al entrar en vista (sin movimiento, ya pintado).
 *  - `hover`: al pasar el cursor.
 *  - `manual`: cuando `[resaltado]` es true (por ejemplo, la fila recién creada).
 * Los estilos viven en `styles.css` (`.resaltador`).
 *
 *   <mark appResaltador>tu plata</mark>
 *   <tr appResaltador disparo="manual" [resaltado]="fila.id === nuevaId">
 */
@Directive({
  selector: '[appResaltador]',
  hostDirectives: [AlEntrarDirective],
  host: {
    class: 'resaltador',
    '[class.resaltador--entrar]': "disparo() === 'entrar'",
    '[class.resaltador--hover]': "disparo() === 'hover'",
    '[class.resaltador--der]': "direccion() === 'der'",
    '[class.resaltado]': "disparo() === 'manual' && resaltado()",
  },
})
export class ResaltadorDirective {
  disparo = input<'entrar' | 'hover' | 'manual'>('entrar');
  direccion = input<'izq' | 'der'>('izq');
  resaltado = input(false);
}
