import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  DOCUMENT,
  OnChanges,
  inject,
  input,
  signal,
} from '@angular/core';
import { gsap } from 'gsap';
import { MonedaPipe } from '../../../pipes/moneda.pipe';

@Component({
  selector: 'app-cifra-animada',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MonedaPipe],
  template: `
    <span aria-hidden="true">{{ visible() | moneda }}</span>
    <span class="visualmente-oculto">{{ valor() | moneda }}</span>
  `,
  styles: ':host { position: relative; }',
})
export class CifraAnimadaComponent implements OnChanges {
  readonly valor = input.required<number>();
  protected readonly visible = signal(0);

  private readonly preferencia = inject(DOCUMENT).defaultView?.matchMedia?.(
    '(prefers-reduced-motion: reduce)',
  );
  private animacion?: gsap.core.Tween;

  constructor() {
    this.preferencia?.addEventListener('change', this.cambiarPreferencia);
    inject(DestroyRef).onDestroy(() => {
      this.preferencia?.removeEventListener('change', this.cambiarPreferencia);
      this.animacion?.kill();
    });
  }

  ngOnChanges(): void {
    const destino = this.valor();
    this.animacion?.kill();
    if (!this.preferencia || this.preferencia.matches || !Number.isFinite(destino)) {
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

  private readonly cambiarPreferencia = (evento: MediaQueryListEvent): void => {
    if (!evento.matches) return;
    this.animacion?.kill();
    this.visible.set(this.valor());
  };
}
