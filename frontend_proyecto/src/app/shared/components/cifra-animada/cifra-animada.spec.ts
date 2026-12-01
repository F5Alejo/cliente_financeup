import { TestBed } from '@angular/core/testing';
import { gsap } from 'gsap';
import { vi } from 'vitest';
import { CifraAnimadaComponent } from './cifra-animada';
import { MovimientoService } from '../../movimiento/movimiento.service';

describe('CifraAnimada', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    localStorage.removeItem('financeup_movimiento_pausado');
    document.documentElement.classList.remove('sin-movimiento');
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

  it('usa el formato recibido en la cifra visible y en la oculta', () => {
    const { ficha } = crearCifra(true);
    ficha.componentRef.setInput('formato', (n: number) => `${n} %`);
    ficha.componentRef.setInput('valor', 14);
    ficha.detectChanges();
    expect(ficha.nativeElement.querySelector('.visualmente-oculto').textContent).toBe('14 %');
    expect(ficha.nativeElement.querySelector('[aria-hidden="true"]').textContent).toBe('14 %');
  });

  it('con pausa global muestra el valor final sin contar', () => {
    localStorage.setItem('financeup_movimiento_pausado', 'true');
    const animar = vi.spyOn(gsap, 'to');
    const { visual, accesible } = crearCifra(false);
    expect(visual?.textContent).toBe(accesible?.textContent);
    expect(animar).not.toHaveBeenCalled();
  });

  it('si se pausa a mitad de la cuenta salta al valor final', () => {
    const animar = gsap.to.bind(gsap);
    vi.spyOn(gsap, 'to').mockImplementation((destino, opciones) => animar(destino, { ...opciones, paused: true }));
    const { ficha, visual, accesible } = crearCifra(false);
    expect(visual?.textContent).toBe('$\u00a00');
    TestBed.inject(MovimientoService).alternar();
    TestBed.tick();
    ficha.detectChanges();
    expect(visual?.textContent).toBe(accesible?.textContent);
  });
});
