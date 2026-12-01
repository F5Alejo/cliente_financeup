import { Component, input, signal } from '@angular/core';

import { Oferta } from '../../../services/alianzas';

/**
 * Logo del aliado: la imagen de la base con su texto alternativo, o las siglas
 * sobre el color del aliado si no tiene logo (o si la imagen no carga).
 * El tamaño y la forma los pone la página con la clase que le asigne.
 */
@Component({
  selector: 'app-marca-aliado',
  template: `
    @if (conLogo()) {
      <img [src]="oferta().urlLogo" [alt]="'Logo de ' + oferta().aliado" (error)="logoRoto.set(true)" />
    } @else {
      {{ oferta().logoText }}
    }
  `,
  styles: `
    :host {
      overflow: hidden;
    }
    img {
      width: 100%;
      height: 100%;
      object-fit: contain;
    }
  `,
  host: { '[style.background]': 'conLogo() ? "#ffffff" : oferta().logoBg' },
})
export class MarcaAliadoComponent {
  readonly oferta = input.required<Pick<Oferta, 'aliado' | 'urlLogo' | 'logoText' | 'logoBg'>>();
  readonly logoRoto = signal(false);

  conLogo(): boolean {
    return !!this.oferta().urlLogo && !this.logoRoto();
  }
}
