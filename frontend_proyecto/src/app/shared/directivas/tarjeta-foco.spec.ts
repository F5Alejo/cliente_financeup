import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { TarjetaFocoDirective } from './tarjeta-foco';

@Component({
  imports: [TarjetaFocoDirective],
  template: '<article appTarjetaFoco><span>Contenido</span></article>',
})
class TarjetaDePrueba {}

describe('TarjetaFocoDirective', () => {
  afterEach(() => vi.unstubAllGlobals());

  function crearTarjeta(permiteBrillo: boolean): HTMLElement {
    const consultarMedios = vi.fn(() => ({ matches: permiteBrillo }));
    vi.stubGlobal('matchMedia', consultarMedios);
    const fixture = TestBed.createComponent(TarjetaDePrueba);
    fixture.detectChanges();
    expect(consultarMedios).toHaveBeenCalledWith(
      '(hover: hover) and (prefers-reduced-motion: no-preference)',
    );
    const tarjeta = fixture.nativeElement.querySelector('article') as HTMLElement;
    vi.spyOn(tarjeta, 'getBoundingClientRect').mockReturnValue(new DOMRect(12, 16, 180, 140));

    return tarjeta;
  }

  function moverCursor(tarjeta: HTMLElement, pointerType = 'mouse'): void {
    tarjeta.querySelector('span')?.dispatchEvent(
      new PointerEvent('pointermove', {
        bubbles: true,
        clientX: 62,
        clientY: 96,
        pointerType,
      }),
    );
  }

  it('ubica el brillo respecto a la tarjeta cuando el puntero está sobre un hijo', () => {
    const tarjeta = crearTarjeta(true);
    moverCursor(tarjeta);

    expect(tarjeta.classList.contains('tarjeta-foco')).toBe(true);
    expect(tarjeta.style.getPropertyValue('--x')).toBe('50px');
    expect(tarjeta.style.getPropertyValue('--y')).toBe('80px');
  });

  it('omite el brillo si el dispositivo o la preferencia de movimiento lo desactiva', () => {
    const tarjeta = crearTarjeta(false);
    moverCursor(tarjeta);

    expect(tarjeta.style.getPropertyValue('--x')).toBe('');
  });

  it('ignora el toque en dispositivos híbridos', () => {
    const tarjeta = crearTarjeta(true);
    moverCursor(tarjeta, 'touch');

    expect(tarjeta.style.getPropertyValue('--x')).toBe('');
  });
});
