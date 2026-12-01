// GUÍA: medidor de avance en tramos (ej. % de una meta).
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { AlEntrarDirective } from '../movimiento/al-entrar.directive';

const TRAMOS = 24;

/**
 * Medidor de avance con forma de horizonte: 24 tramos que suben como el logo y
 * se llenan según el avance. Reemplaza los anillos y las barras planas de progreso.
 * Al entrar en vista los tramos suben y se encienden uno tras otro hasta el avance.
 *
 *   <app-medidor [valor]="1800000" [maximo]="2500000" etiqueta="Avance de Vacaciones" />
 */
@Component({
  selector: 'app-medidor',
  changeDetection: ChangeDetectionStrategy.OnPush,
  hostDirectives: [AlEntrarDirective],
  template: `
    <span
      class="medidor"
      [class.medidor--oscuro]="sobre() === 'oscuro'"
      [class.medidor--plano]="plano()"
      [class.medidor--animado]="animar()"
      role="meter"
      [attr.aria-label]="etiqueta()"
      aria-valuemin="0"
      [attr.aria-valuemax]="maximo()"
      [attr.aria-valuenow]="valorAcotado()"
      [attr.aria-valuetext]="porcentaje() + '%'">
      @for (t of tramos(); track $index) {
        <i [style.height.%]="t.alto" [style.--i]="$index" [class.lleno]="t.lleno"></i>
      }
    </span>
  `,
  styles: `
    :host { display: block; line-height: 0; }
    .medidor {
      display: flex;
      align-items: flex-end;
      gap: 2px;
      width: 100%;
      height: var(--medidor-alto, 22px);
    }
    i {
      --vacio: var(--surface-sunk);
      flex: 1;
      border-radius: 2px 2px 0 0;
      background: var(--vacio);
      transform-origin: bottom;
    }
    i.lleno { background: var(--medidor-color, var(--brand-strong)); }
    .medidor--oscuro i { --vacio: rgba(182, 223, 192, 0.2); }
    .medidor--oscuro i.lleno { background: var(--lime); }
    .medidor--plano i { height: 100% !important; }
    @media (prefers-reduced-motion: no-preference) {
      .medidor--animado i { transition: background-color var(--dur-base) var(--ease-out); }
      :host(.por-entrar) i { transform: scaleY(0.2); }
      :host(.por-entrar) i.lleno { background: var(--vacio); }
      :host(.con-entrada) i {
        animation: medidor-sube 480ms var(--ease-sube) backwards;
        animation-delay: calc(var(--i, 0) * 18ms);
      }
      :host(.con-entrada) i.lleno {
        animation:
          medidor-sube 480ms var(--ease-sube) backwards,
          medidor-enciende 260ms ease-out backwards;
        animation-delay: calc(var(--i, 0) * 18ms), calc(var(--i, 0) * 18ms + 240ms);
      }
    }
    @keyframes medidor-sube { from { transform: scaleY(0.2); } }
    @keyframes medidor-enciende { from { background: var(--vacio); } }
  `,
})
export class MedidorComponent {
  valor = input.required<number>();
  maximo = input.required<number>();
  etiqueta = input.required<string>();
  sobre = input<'claro' | 'oscuro'>('claro');
  /** Tramos de igual altura, para espacios muy bajos. */
  plano = input(false);
  animar = input(false);

  readonly valorAcotado = computed(() => Math.max(0, Math.min(this.valor(), this.maximo())));
  readonly porcentaje = computed(() =>
    this.maximo() > 0 ? Math.round((this.valorAcotado() / this.maximo()) * 100) : 0,
  );

  readonly tramos = computed(() => {
    const llenos = Math.round((this.porcentaje() / 100) * TRAMOS);
    return Array.from({ length: TRAMOS }, (_, i) => ({
      alto: Math.round(38 + (i / (TRAMOS - 1)) * 62),
      // Si hay algún avance, al menos un tramo se enciende.
      lleno: i < llenos || (i === 0 && this.porcentaje() > 0),
    }));
  });
}
