import { TestBed } from '@angular/core/testing';
import { gsap } from 'gsap';
import { vi } from 'vitest';
import { CifraAnimadaComponent } from './cifra-animada';

describe('CifraAnimada', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  function crearCifra(reducir: boolean) {
    const preferencia = Object.assign(new EventTarget(), { matches: reducir });
    vi.stubGlobal('matchMedia', vi.fn(() => preferencia));
    const ficha = TestBed.createComponent(CifraAnimadaComponent);
    ficha.componentRef.setInput('valor', 1_850_000);
    ficha.detectChanges();
    const raiz: HTMLElement = ficha.nativeElement;
    return {
      ficha,
      preferencia,
      visual: raiz.querySelector('[aria-hidden="true"]'),
      accesible: raiz.querySelector('.visualmente-oculto'),
    };
  }

  it('presenta el valor final de inmediato con movimiento reducido, también al actualizar', () => {
    const animar = vi.spyOn(gsap, 'to');
    const { ficha, visual, accesible } = crearCifra(true);
    expect(visual?.textContent).toBe('$\u00a01.850.000');
    expect(accesible?.textContent).toBe(visual?.textContent);

    ficha.componentRef.setInput('valor', -250_000);
    ficha.detectChanges();
    expect(visual?.textContent).toBe('-$\u00a0250.000');
    expect(accesible?.textContent).toBe(visual?.textContent);
    expect(animar).not.toHaveBeenCalled();
  });

  it('mantiene el valor final accesible durante todo el conteo visual', () => {
    const animar = gsap.to.bind(gsap);
    const animaciones = vi.spyOn(gsap, 'to').mockImplementation((destino, opciones) =>
      animar(destino, { ...opciones, paused: true }),
    );
    const { ficha, visual, accesible, preferencia } = crearCifra(false);
    expect(visual?.textContent).toBe('$\u00a00');
    expect(accesible?.textContent).toBe('$\u00a01.850.000');
    expect(accesible?.hasAttribute('aria-live')).toBe(false);

    animaciones.mock.results[0].value.progress(1);
    ficha.detectChanges();
    expect(visual?.textContent).toBe(accesible?.textContent);

    ficha.componentRef.setInput('valor', 2_000_000);
    ficha.detectChanges();
    expect(visual?.textContent).toBe('$\u00a01.850.000');
    expect(accesible?.textContent).toBe('$\u00a02.000.000');

    preferencia.matches = true;
    preferencia.dispatchEvent(Object.assign(new Event('change'), { matches: true }));
    ficha.detectChanges();
    expect(visual?.textContent).toBe(accesible?.textContent);
  });
});
