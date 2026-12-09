// GUÍA: efecto de luz que sigue al mouse sobre las tarjetas.
import { DOCUMENT } from '@angular/common';
import { Directive, ElementRef, inject } from '@angular/core';

@Directive({
  selector: '[appTarjetaFoco]',
  host: {
    class: 'tarjeta-foco',
    '(pointermove)': 'mover($event)',
  },
})
export class TarjetaFocoDirective {
  private readonly tarjeta = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly conBrillo = inject(DOCUMENT).defaultView?.matchMedia?.(
    '(hover: hover) and (prefers-reduced-motion: no-preference)',
  );

  mover(evento: PointerEvent): void {
    if (!this.conBrillo?.matches || evento.pointerType === 'touch') return;

    // El evento puede venir de un hijo. Las coordenadas son de la tarjeta.
    const borde = this.tarjeta.getBoundingClientRect();
    this.tarjeta.style.setProperty('--x', `${evento.clientX - borde.left}px`);
    this.tarjeta.style.setProperty('--y', `${evento.clientY - borde.top}px`);
  }
}
