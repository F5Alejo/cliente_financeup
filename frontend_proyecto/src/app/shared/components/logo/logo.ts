import {
  afterNextRender,
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
} from '@angular/core';
import { MovimientoService } from '../../movimiento/movimiento.service';

import { COMPOSICIONES, ISOTIPO, LETRAS, TamanoOptico, VarianteLogo } from './logo-trazos';

/** color: fondos claros · claro: fondos oscuros o verdes · mono: una tinta (toma `color` del contenedor) */
export type TonoLogo = 'color' | 'claro' | 'mono';

/**
 * Logo de FinanceUp en SVG en línea (sin peticiones ni ids repetidos).
 * El alto lo pone quien lo usa (`height` en el host); el ancho sale de la proporción.
 * Versiones y reglas de uso: DESIGN.md › Logo.
 *
 * Con `armar`, el logo se arma al entrar en vista: suben las columnas, aparecen la
 * curva y la flecha y entra la palabra (≤ 1,2 s, una vez). Sin movimiento, dentro
 * del Admin o sin `armar`, se pinta completo y sin animación.
 */
@Component({
  selector: 'app-logo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[attr.data-tono]': 'tono()', '[attr.data-variante]': 'variante()' },
  template: `<svg
    xmlns="http://www.w3.org/2000/svg"
    [attr.viewBox]="comp().viewBox"
    [attr.role]="decorativo() ? null : 'img'"
    [attr.aria-label]="decorativo() ? null : etiqueta()"
    [attr.aria-hidden]="decorativo() ? 'true' : null"
    focusable="false">
    @if (comp().iso) {
      <path class="logo__curva" [attr.d]="iso().cu" />
      <path class="logo__barra" [attr.d]="iso().b1" />
      <path class="logo__barra" [attr.d]="iso().b2" />
      <path class="logo__flecha" [attr.d]="iso().fl" />
    }
    @if (comp().fin) {
      <path class="logo__fin" [attr.transform]="comp().fin" [attr.d]="letras.fin" />
      <path class="logo__up" [attr.transform]="comp().up" [attr.d]="letras.up" />
    }
  </svg>`,
  styles: `
    :host {
      /* colores del logo (no son tokens de interfaz: son los de la marca) */
      --logo-barras: #35a84d;
      --logo-curva: #7ed956;
      --logo-fin: #35a84d;
      --logo-up: #7ed956;
      display: inline-block;
      flex-shrink: 0;
      height: 40px;
      line-height: 0;
      vertical-align: middle;
    }
    :host([data-tono='claro']) {
      --logo-barras: #4cbb62;
      --logo-curva: var(--lime, #9be15d);
      --logo-fin: #ffffff;
      --logo-up: var(--lime, #9be15d);
    }
    :host([data-tono='mono']) {
      --logo-barras: currentColor;
      --logo-curva: currentColor;
      --logo-fin: currentColor;
      --logo-up: currentColor;
    }
    svg {
      display: block;
      height: 100%;
      width: auto;
      overflow: visible;
    }
    .logo__barra { transform-box: fill-box; transform-origin: 50% 100%; }
    .logo__barra,
    .logo__flecha { fill: var(--logo-barras); }
    .logo__curva { fill: var(--logo-curva); }
    .logo__fin { fill: var(--logo-fin); }
    .logo__up { fill: var(--logo-up); }
  `,
})
export class LogoComponent {
  variante = input<VarianteLogo>('horizontal');
  tono = input<TonoLogo>('color');
  /** chico: cortes más abiertos para pantalla (hasta ~96 px de alto) · grande: piezas grandes o impresas */
  tamano = input<TamanoOptico>('chico');
  /** true cuando el enlace o el contenedor ya dice "FinanceUp" */
  decorativo = input(false, { transform: booleanAttribute });
  etiqueta = input('FinanceUp');
  /** Se arma desde sus columnas al entrar en vista (confirmaciones, cierre de la home, certificado). */
  armar = input(false, { transform: booleanAttribute });

  protected readonly letras = LETRAS;
  protected comp = computed(() => COMPOSICIONES[this.tamano()][this.variante()]);
  protected iso = computed(() => ISOTIPO[this.tamano()]);

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly movimiento = inject(MovimientoService);
  private contexto?: gsap.Context;
  private vivo = true;
  private observador?: IntersectionObserver;

  constructor() {
    afterNextRender(() => void this.preparar());
    // Si la persona pausa a mitad, el logo queda completo.
    effect(() => {
      if (!this.movimiento.permitido()) this.quitar();
    });
    inject(DestroyRef).onDestroy(() => {
      this.vivo = false;
      this.quitar();
    });
  }

  /** GSAP se carga solo aquí: el logo del encabezado va en el paquete inicial y no lo necesita. */
  private async preparar(): Promise<void> {
    if (!this.armar() || !this.movimiento.permitido() || this.host.closest('.admin-ui')) return;
    const { gsap } = await import('gsap');
    if (!this.vivo || !this.movimiento.permitido()) return;
    let linea!: gsap.core.Timeline;
    this.contexto = gsap.context(() => {
      linea = gsap.timeline({ paused: true, defaults: { ease: 'power3.out' } });
      linea
        .from('.logo__barra', { scaleY: 0, duration: 0.5, stagger: 0.08 })
        .from('.logo__curva, .logo__flecha', { opacity: 0, y: 6, duration: 0.4, stagger: 0.08 }, '-=0.2')
        .from('.logo__fin, .logo__up', { opacity: 0, x: -8, duration: 0.4, stagger: 0.08 }, '-=0.15');
    }, this.host);
    const Observador = globalThis.IntersectionObserver;
    if (typeof Observador !== 'function') {
      linea.play();
      return;
    }
    this.observador = new Observador(
      (entradas) => {
        if (!entradas.some((e) => e.isIntersecting)) return;
        this.observador?.disconnect();
        linea.play();
      },
      { threshold: 0.4 },
    );
    this.observador.observe(this.host);
  }

  private quitar(): void {
    this.observador?.disconnect();
    this.contexto?.revert();
    this.contexto = undefined;
  }
}
