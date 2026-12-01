import { ChangeDetectionStrategy, Component, input, linkedSignal } from '@angular/core';
import { AlEntrarDirective } from '../movimiento/al-entrar.directive';

/**
 * Imagen entre dos textos (media-between-text de Fancy): al entrar en vista, la
 * imagen se abre desde el centro entre las dos partes de la frase. Sin movimiento
 * ya está abierta. La imagen es decorativa salvo que se le dé `alt`. Si no carga,
 * el hueco desaparece y la frase queda seguida.
 *
 *   <h2><app-medio-entre-texto antes="Aprende" despues="a tu ritmo." src="…" /></h2>
 */
@Component({
  selector: 'app-medio-entre-texto',
  changeDetection: ChangeDetectionStrategy.OnPush,
  hostDirectives: [AlEntrarDirective],
  // Los espacios van pegados a los textos: Angular borra los que quedan sueltos junto al @if.
  template: `{{ antes() }} @if (!fallo()) {<span class="met__medio"
      ><img [src]="src()" [attr.alt]="alt()" loading="lazy" decoding="async" (error)="fallo.set(true)"
    /></span>} {{ despues() }}`,
  styles: `
    :host { display: inline; }
    .met__medio {
      display: inline-block;
      width: var(--met-ancho, 2.6em);
      height: 0.86em;
      margin-inline: 0.04em;
      overflow: hidden;
      vertical-align: -0.06em;
      border-radius: 999px;
      background: var(--brand-wash, #e8f5ec);
    }
    img { display: block; width: 100%; height: 100%; object-fit: cover; }
    /* El hueco queda reservado desde el principio y la imagen se abre desde el
       centro con un recorte: así la frase no se reacomoda (CLS 0). */
    @media (prefers-reduced-motion: no-preference) {
      :host(.por-entrar) .met__medio { clip-path: inset(0 50% round 999px); }
      :host(.con-entrada) .met__medio {
        animation: met-abre 900ms var(--ease-sube) 200ms backwards;
      }
      :host(.con-entrada) img { animation: met-acerca 1200ms var(--ease-sube) 200ms backwards; }
    }
    @keyframes met-abre { from { clip-path: inset(0 50% round 999px); } }
    @keyframes met-acerca { from { scale: 1.35; } }
  `,
})
export class MedioEntreTextoComponent {
  antes = input.required<string>();
  despues = input.required<string>();
  src = input.required<string>();
  alt = input('');
  /** La imagen no cargó; vuelve a intentarlo si cambia `src`. */
  protected readonly fallo = linkedSignal({ source: this.src, computation: () => false });
}
