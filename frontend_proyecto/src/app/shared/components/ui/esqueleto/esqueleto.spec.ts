import { TestBed } from '@angular/core/testing';
import { EsqueletoComponent } from './esqueleto';

describe('EsqueletoComponent', () => {
  it('dibuja las líneas decorativas con las medidas solicitadas', async () => {
    const fixture = TestBed.createComponent(EsqueletoComponent);
    fixture.componentRef.setInput('lineas', 3);
    fixture.componentRef.setInput('alto', '20px');
    fixture.componentRef.setInput('ancho', '80%');
    await fixture.whenStable();

    const raiz: HTMLElement = fixture.nativeElement;
    const barras = raiz.querySelectorAll<HTMLElement>('.esqueleto');
    expect(raiz.getAttribute('aria-hidden')).toBe('true');
    expect(barras).toHaveLength(3);
    for (const barra of barras) {
      expect(barra.style.height).toBe('20px');
      expect(barra.style.width).toBe('80%');
    }

    fixture.componentRef.setInput('forma', 'bloque');
    await fixture.whenStable();
    expect(raiz.querySelectorAll('.esqueleto')).toHaveLength(1);
    expect(raiz.querySelector('.esqueleto-bloque')).not.toBeNull();
  });
});
