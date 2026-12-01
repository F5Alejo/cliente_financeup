import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  input,
  viewChild,
} from '@angular/core';

/**
 * Cinta que corre sola (simple-marquee de Fancy). Proyecta su contenido una vez
 * y pone al lado una copia con `aria-hidden` e `inert`, así el lector y el teclado
 * recorren la lista una sola vez. Es el único bucle permitido del sitio: se detiene
 * con el cursor encima, con el foco dentro, con la pausa global (queda en `paused`)
 * y no corre con movimiento reducido. La copia se rehace si cambia el contenido.
 *
 *   <app-cinta etiqueta="Entidades aliadas"><ul>…</ul></app-cinta>
 */
@Component({
  selector: 'app-cinta',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    role: 'region',
    '[attr.aria-label]': 'etiqueta() || null',
    '[style.--cinta-duracion]': "duracion() + 's'",
  },
  template: `
    <div class="cinta__pista">
      <div class="cinta__grupo" #original><ng-content /></div>
      <div class="cinta__grupo cinta__copia" #copia aria-hidden="true" inert></div>
    </div>
  `,
  styles: `
    :host {
      display: block;
      overflow: hidden;
      mask-image: linear-gradient(90deg, transparent, #000 6%, #000 94%, transparent);
    }
    .cinta__pista { display: flex; width: max-content; }
    /* Cada grupo ocupa al menos el ancho de la cinta: así -50 % siempre empalma. */
    .cinta__grupo {
      display: flex;
      flex-shrink: 0;
      justify-content: space-around;
      min-width: var(--cinta-ancho, 100vw);
    }
    .cinta__copia { display: none; }
    @media (prefers-reduced-motion: no-preference) {
      .cinta__copia { display: flex; }
      .cinta__pista { animation: cinta-corre var(--cinta-duracion) linear infinite; }
      :host(:hover) .cinta__pista,
      :host(:focus-within) .cinta__pista { animation-play-state: paused; }
      /* La pausa global no la reinicia: la deja quieta donde iba. */
      :host-context(html.sin-movimiento) .cinta__pista {
        animation-duration: var(--cinta-duracion) !important;
        animation-iteration-count: infinite !important;
        animation-play-state: paused;
      }
    }
    @keyframes cinta-corre { to { translate: -50% 0; } }
  `,
})
export class CintaComponent {
  etiqueta = input('');
  /** Segundos por vuelta. */
  duracion = input(48);

  private readonly original = viewChild.required<ElementRef<HTMLElement>>('original');
  private readonly copia = viewChild.required<ElementRef<HTMLElement>>('copia');
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  constructor() {
    let observador: MutationObserver | undefined;
    let medidor: ResizeObserver | undefined;
    afterNextRender(() => {
      const copiar = () => {
        const destino = this.copia().nativeElement;
        destino.replaceChildren(
          ...Array.from(this.original().nativeElement.childNodes, (n) => n.cloneNode(true)),
        );
        // Los ids no se repiten y nada de la copia recibe foco.
        destino.querySelectorAll('[id]').forEach((el) => el.removeAttribute('id'));
      };
      copiar();
      if (typeof MutationObserver === 'function') {
        observador = new MutationObserver(copiar);
        observador.observe(this.original().nativeElement, { childList: true, subtree: true, characterData: true });
      }
      if (typeof ResizeObserver === 'function') {
        medidor = new ResizeObserver(([e]) =>
          this.host.style.setProperty('--cinta-ancho', `${Math.round(e.contentRect.width)}px`),
        );
        medidor.observe(this.host);
      }
    });
    inject(DestroyRef).onDestroy(() => {
      observador?.disconnect();
      medidor?.disconnect();
    });
  }
}
