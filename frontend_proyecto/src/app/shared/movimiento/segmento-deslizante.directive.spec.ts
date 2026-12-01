import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { SegmentoDeslizanteDirective } from './segmento-deslizante.directive';

@Component({
  imports: [SegmentoDeslizanteDirective],
  template: `<div class="segmentos" role="group" aria-label="Tipo" appSegmentoDeslizante>
    @for (o of opciones; track o) {
      <button type="button" [attr.aria-pressed]="activa() === o">{{ o }}</button>
    }
  </div>`,
})
class ConSegmentos {
  readonly opciones = ['Todo', 'Ingresos', 'Gastos'];
  readonly activa = signal('Todo');
}

/** jsdom no mide: cada botón dice su posición y ancho por su orden. */
function medir(grupo: HTMLElement): void {
  grupo.querySelectorAll<HTMLElement>('button').forEach((b, i) => {
    Object.defineProperty(b, 'offsetLeft', { configurable: true, value: 3 + i * 90 });
    Object.defineProperty(b, 'offsetWidth', { configurable: true, value: 80 + i * 5 });
  });
}

describe('SegmentoDeslizanteDirective', () => {
  it('fija --seg-x y --seg-w del botón presionado', async () => {
    const ficha = TestBed.createComponent(ConSegmentos);
    ficha.detectChanges();
    const grupo = (ficha.nativeElement as HTMLElement).querySelector<HTMLElement>('.segmentos')!;
    medir(grupo);
    TestBed.tick();
    await new Promise((r) => setTimeout(r));
    await vi.waitFor(() => expect(grupo.classList.contains('segmentos--deslizante')).toBe(true));
    expect(grupo.style.getPropertyValue('--seg-x')).toBe('3px');
    expect(grupo.style.getPropertyValue('--seg-w')).toBe('80px');

    ficha.componentInstance.activa.set('Gastos');
    ficha.detectChanges();
    await vi.waitFor(() => expect(grupo.style.getPropertyValue('--seg-x')).toBe('183px'));
    expect(grupo.style.getPropertyValue('--seg-w')).toBe('90px');
  });

  it('sin botón presionado no muestra la pastilla', async () => {
    const ficha = TestBed.createComponent(ConSegmentos);
    ficha.componentInstance.activa.set('Ninguna');
    ficha.detectChanges();
    const grupo = (ficha.nativeElement as HTMLElement).querySelector<HTMLElement>('.segmentos')!;
    medir(grupo);
    TestBed.tick();
    await new Promise((r) => setTimeout(r));
    expect(grupo.style.getPropertyValue('--seg-w')).toBe('0px');
  });
});
