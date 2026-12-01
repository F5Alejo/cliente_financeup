import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  DOCUMENT,
  effect,
  ElementRef,
  inject,
  input,
} from '@angular/core';
import { MovimientoService } from '../movimiento/movimiento.service';
import { partir, punteroFino } from './texto-partido';

/**
 * Texto que responde a la cercanía del cursor (text-cursor-proximity y
 * variable-font-cursor-proximity de Fancy). Cada letra cambia su peso (Inter es
 * variable) y se levanta un poco según la distancia al cursor dentro de `zona`.
 * Solo con puntero fino y movimiento permitido. Sin cursor queda el texto normal.
 *
 *   <h1><app-texto-proximidad texto="Tu plata, clara." [pesoBase]="800" [pesoCerca]="500" /></h1>
 */
@Component({
  selector: 'app-texto-proximidad',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="visualmente-oculto">{{ texto() }}</span>
    <span aria-hidden="true">
      @for (p of palabras(); track $index; let ultima = $last) {
        <span class="tp__palabra">
          @for (l of p.letras; track $index) {
            <span class="tp__letra">{{ l.c }}</span>
          }
        </span>{{ ultima ? '' : ' ' }}<ng-container />
      }
    </span>
  `,
  styles: `
    :host { display: inline; }
    .tp__palabra { display: inline-block; white-space: nowrap; }
    .tp__letra {
      display: inline-block;
      font-variation-settings: 'wght' var(--tp-peso, var(--tp-base));
      translate: 0 calc(var(--tp-cerca, 0) * var(--tp-alza, -0.06em));
      transition: font-variation-settings 160ms linear, translate 160ms linear;
    }
  `,
  host: { '[style.--tp-base]': 'pesoBase()' },
})
export class TextoProximidadComponent {
  texto = input.required<string>();
  pesoBase = input(700);
  pesoCerca = input(450);
  /** Radio en px dentro del cual una letra reacciona. */
  radio = input(140);
  /** Selector del contenedor donde se escucha el cursor (por defecto, el padre de la pieza). */
  zona = input<string | null>(null);

  readonly palabras = computed(() => partir(this.texto()));

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly movimiento = inject(MovimientoService);
  private readonly ventana = inject(DOCUMENT).defaultView;
  private readonly fino = punteroFino();
  private letras: HTMLElement[] = [];
  private centros: { x: number; y: number }[] = [];
  private cuadro = 0;
  private ultimo?: PointerEvent;

  constructor() {
    let zona: HTMLElement | null = null;
    const mover = (e: PointerEvent) => {
      if (e.pointerType === 'touch' || !this.fino?.matches || !this.movimiento.permitido()) return;
      this.ultimo = e;
      if (!this.cuadro) this.cuadro = this.ventana?.requestAnimationFrame(() => this.pintar()) ?? 0;
    };
    const medir = () => this.medir();
    const salir = () => this.limpiar();

    afterNextRender(() => {
      if (this.host.closest('.admin-ui')) return;
      this.letras = Array.from(this.host.querySelectorAll<HTMLElement>('.tp__letra'));
      const selector = this.zona();
      zona = (selector ? this.host.closest<HTMLElement>(selector) : null) ?? this.host.parentElement;
      zona?.addEventListener('pointerenter', medir);
      zona?.addEventListener('pointermove', mover);
      zona?.addEventListener('pointerleave', salir);
    });

    effect(() => {
      if (!this.movimiento.permitido()) this.limpiar();
    });

    inject(DestroyRef).onDestroy(() => {
      zona?.removeEventListener('pointerenter', medir);
      zona?.removeEventListener('pointermove', mover);
      zona?.removeEventListener('pointerleave', salir);
      if (this.cuadro) this.ventana?.cancelAnimationFrame(this.cuadro);
    });
  }

  /** Centros en coordenadas de página: no cambian al hacer scroll. */
  private medir(): void {
    const x = this.ventana?.scrollX ?? 0;
    const y = this.ventana?.scrollY ?? 0;
    this.centros = this.letras.map((l) => {
      const r = l.getBoundingClientRect();
      return { x: r.left + r.width / 2 + x, y: r.top + r.height / 2 + y };
    });
  }

  private pintar(): void {
    this.cuadro = 0;
    const e = this.ultimo;
    if (!e) return;
    if (this.centros.length !== this.letras.length) this.medir();
    const px = e.clientX + (this.ventana?.scrollX ?? 0);
    const py = e.clientY + (this.ventana?.scrollY ?? 0);
    const radio = this.radio();
    const base = this.pesoBase();
    const cerca = this.pesoCerca();
    this.letras.forEach((letra, i) => {
      const c = this.centros[i];
      const d = Math.hypot(px - c.x, py - c.y);
      const t = Math.max(0, 1 - d / radio);
      // Curva suave: cerca del cursor cambia más, en el borde casi nada.
      const k = t * t * (3 - 2 * t);
      letra.style.setProperty('--tp-peso', String(Math.round(base + (cerca - base) * k)));
      letra.style.setProperty('--tp-cerca', k.toFixed(3));
    });
  }

  private limpiar(): void {
    this.ultimo = undefined;
    for (const letra of this.letras) {
      letra.style.removeProperty('--tp-peso');
      letra.style.removeProperty('--tp-cerca');
    }
  }
}
