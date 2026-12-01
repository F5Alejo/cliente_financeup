import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  linkedSignal,
  untracked,
} from '@angular/core';
import { AlEntrarDirective } from '../movimiento/al-entrar.directive';
import { MovimientoService } from '../movimiento/movimiento.service';
import { disparador, grafemas, punteroFino } from './texto-partido';

const SIGNOS = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789';

/**
 * Texto revuelto (scramble-in y scramble-hover de Fancy): los caracteres pasan por
 * signos al azar y se fijan de izquierda a derecha. `entrada` lo hace al entrar en
 * vista; `hover`, al pasar el cursor por el enlace o botón que lo contiene. Ideal
 * para códigos (certificado, radicado). Ancho fijo con cifras tabulares.
 *
 *   <app-revuelto texto="FU-2026-0042" modo="entrada" />
 */
@Component({
  selector: 'app-revuelto',
  changeDetection: ChangeDetectionStrategy.OnPush,
  hostDirectives: [AlEntrarDirective],
  template: `
    <span class="visualmente-oculto">{{ texto() }}</span>
    <span aria-hidden="true" class="rv">{{ visible() }}</span>
  `,
  styles: `
    :host { display: inline-block; }
    .rv { font-variant-numeric: tabular-nums; white-space: pre; }
  `,
})
export class RevueltoComponent {
  texto = input.required<string>();
  modo = input<'entrada' | 'hover'>('entrada');
  /** Duración total en ms. */
  duracion = input(900);

  /** Antes de entrar, sin movimiento o si cambia el texto, se ve el texto final. */
  readonly visible = linkedSignal(() => this.texto());

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly movimiento = inject(MovimientoService);
  private readonly fino = punteroFino();
  private intervalo?: ReturnType<typeof setInterval>;

  constructor() {
    const entrada = inject(AlEntrarDirective);
    entrada.alEntrar.subscribe(() => {
      if (this.modo() === 'entrada') this.revolver();
    });

    effect(() => {
      if (!this.movimiento.permitido()) untracked(() => this.detener(true));
    });

    const alPasar = (e: PointerEvent) => {
      if (this.modo() === 'hover' && e.pointerType !== 'touch' && this.fino?.matches) this.revolver();
    };
    let objetivo: HTMLElement | undefined;
    afterNextRender(() => {
      if (this.host.closest('.admin-ui')) return;
      objetivo = disparador(this.host);
      objetivo.addEventListener('pointerenter', alPasar);
    });
    inject(DestroyRef).onDestroy(() => {
      this.detener();
      objetivo?.removeEventListener('pointerenter', alPasar);
    });
  }

  private revolver(): void {
    if (!this.movimiento.permitido()) return;
    this.detener();
    const final = grafemas(this.texto());
    const paso = 40;
    const total = Math.max(1, Math.round(this.duracion() / paso));
    let n = 0;
    this.intervalo = setInterval(() => {
      n++;
      const fijas = Math.floor((n / total) * final.length);
      this.visible.set(
        final
          .map((c, i) => (i < fijas || c === ' ' || c === '-' ? c : SIGNOS[Math.floor(Math.random() * SIGNOS.length)]))
          .join(''),
      );
      if (n >= total) this.detener(true);
    }, paso);
  }

  private detener(alFinal = false): void {
    clearInterval(this.intervalo);
    this.intervalo = undefined;
    if (alFinal) this.visible.set(this.texto());
  }
}
