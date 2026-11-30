import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { AlEntrarDirective } from '../movimiento/al-entrar.directive';
import { MovimientoService } from '../movimiento/movimiento.service';
import { grafemas } from './texto-partido';

/**
 * Texto que rota (text-rotate de Fancy): al entrar en vista recorre las palabras
 * una vez, letra por letra desde abajo, y se queda en la última. No es un bucle.
 * El lector oye la palabra final, o `leer` si se le da la frase completa.
 *
 *   Aprende a <app-texto-rota [palabras]="['ahorrar', 'invertir', 'presupuestar']" />
 */
@Component({
  selector: 'app-texto-rota',
  changeDetection: ChangeDetectionStrategy.OnPush,
  hostDirectives: [AlEntrarDirective],
  template: `
    <span class="visualmente-oculto">{{ leer() || final() }}</span>
    <span class="rota" aria-hidden="true">
      @for (palabra of actual(); track indice()) {
        <span class="rota__palabra">
          @for (c of palabra; track $index) {
            <span class="rota__letra" [style.--i]="$index">{{ c }}</span>
          }
        </span>
      }
    </span>
  `,
  styles: `
    :host { display: inline-block; }
    .rota {
      display: inline-flex;
      overflow: clip;
      overflow-clip-margin: 0.1em;
      padding-block: 0.12em;
      margin-block: -0.12em;
      vertical-align: bottom;
      white-space: pre;
    }
    .rota__letra { display: inline-block; }
    @media (prefers-reduced-motion: no-preference) {
      :host(.con-entrada) .rota__letra {
        animation: rota-entra 520ms var(--ease-sube) backwards;
        animation-delay: calc(var(--i, 0) * 24ms);
      }
    }
    @keyframes rota-entra { from { translate: 0 105%; opacity: 0; } }
  `,
})
export class TextoRotaComponent {
  palabras = input.required<readonly string[]>();
  /** Tiempo en ms que se queda cada palabra antes de pasar a la siguiente. */
  intervalo = input(1500);
  /** Lo que oye el lector en lugar de la palabra final (por ejemplo, la frase completa). */
  leer = input('');

  readonly indice = signal(0);
  readonly final = computed(() => this.palabras().at(-1) ?? '');
  readonly actual = computed(() => [grafemas(this.palabras()[this.indice()] ?? '')]);

  private readonly movimiento = inject(MovimientoService);
  private temporizador?: ReturnType<typeof setTimeout>;

  constructor() {
    const entrada = inject(AlEntrarDirective);
    entrada.alEntrar.subscribe(() => this.siguiente());
    // Sin movimiento (o si se pausa a mitad), se queda en la palabra final.
    effect(() => {
      if (this.movimiento.permitido()) return;
      const total = this.palabras().length;
      untracked(() => {
        clearTimeout(this.temporizador);
        this.indice.set(Math.max(0, total - 1));
      });
    });
    inject(DestroyRef).onDestroy(() => clearTimeout(this.temporizador));
  }

  private siguiente(): void {
    if (this.indice() >= this.palabras().length - 1) return;
    this.temporizador = setTimeout(() => {
      if (!this.movimiento.permitido()) return;
      this.indice.update((i) => i + 1);
      this.siguiente();
    }, this.intervalo());
  }
}
