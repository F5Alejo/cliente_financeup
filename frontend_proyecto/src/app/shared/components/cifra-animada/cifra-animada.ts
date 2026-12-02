// GUÍA: número que cuenta hasta su valor ($ 0 → $ 1.200.000).
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  OnChanges,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { gsap } from 'gsap';
import { MonedaPipe } from '../../../pipes/moneda.pipe';
import { MovimientoService } from '../../movimiento/movimiento.service';

/**
 * Cifra que cuenta hasta su valor. El valor final siempre está en el texto oculto,
 * así un lector de pantalla no oye la cuenta. Sin movimiento (reducido o pausa
 * global) o dentro del Admin, muestra el valor final de una vez.
 * `formato` reemplaza al formato de moneda (por ejemplo, `n => n + ' %'`).
 */
@Component({
  selector: 'app-cifra-animada',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MonedaPipe],
  template: `
    @if (formato(); as f) {
      <span aria-hidden="true">{{ f(visible()) }}</span>
      <span class="visualmente-oculto">{{ f(valor()) }}</span>
    } @else {
      <span aria-hidden="true">{{ visible() | moneda }}</span>
      <span class="visualmente-oculto">{{ valor() | moneda }}</span>
    }
  `,
  styles: ':host { position: relative; }',
})
export class CifraAnimadaComponent implements OnChanges {
  readonly valor = input.required<number>();
  readonly formato = input<((n: number) => string) | null>(null);
  protected readonly visible = signal(0);

  private readonly movimiento = inject(MovimientoService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private animacion?: gsap.core.Tween;

  constructor() {
    // Si la persona pausa o reduce el movimiento a mitad de la cuenta, salta al final.
    effect(() => {
      if (this.movimiento.permitido()) return;
      untracked(() => {
        this.animacion?.kill();
        this.visible.set(this.valor());
      });
    });
    inject(DestroyRef).onDestroy(() => this.animacion?.kill());
  }

  ngOnChanges(): void {
    const destino = this.valor();
    this.animacion?.kill();
    if (!this.movimiento.permitido() || !Number.isFinite(destino) || this.host.closest('.admin-ui')) {
      this.visible.set(destino);
      return;
    }

    // Si llega otro valor durante el conteo, continúa desde la cifra que se veía.
    const actual = { monto: Number.isFinite(this.visible()) ? this.visible() : 0 };
    if (actual.monto === destino) return;
    this.animacion = gsap.to(actual, {
      monto: destino,
      duration: 0.6,
      ease: 'power3.out',
      onUpdate: () => this.visible.set(actual.monto),
    });
  }
}
