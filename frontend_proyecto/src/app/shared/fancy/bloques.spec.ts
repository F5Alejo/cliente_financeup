import { Component, signal, Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { MovimientoService } from '../movimiento/movimiento.service';
import { CintaComponent } from './cinta';
import { FlotarDirective } from './flotar.directive';
import { LineaElasticaComponent } from './linea-elastica';
import { MedioEntreTextoComponent } from './medio-entre-texto';
import { ParallaxPunteroDirective } from './parallax-puntero.directive';
import { TarjetasApiladasComponent } from './tarjetas-apiladas';

/** Simula el entorno: movimiento reducido, puntero fino, IntersectionObserver y rAF inmediato. */
function entorno(o: { reducido?: boolean; fino?: boolean; observador?: boolean; rafInmediato?: boolean } = {}): void {
  vi.stubGlobal(
    'matchMedia',
    vi.fn((q: string) => ({
      matches: q.includes('reduce') ? !!o.reducido : q.includes('pointer: fine') ? o.fino !== false : false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
  vi.stubGlobal(
    'IntersectionObserver',
    o.observador
      ? class {
          observe = vi.fn();
          disconnect = vi.fn();
        }
      : undefined,
  );
  // Solo para el parallax: el ticker de GSAP se llamaría a sí mismo sin fin.
  if (o.rafInmediato) {
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      cb(0);
      return 0;
    });
  }
}

function puntero(tipo: string, x: number, y: number, pointerType = 'mouse'): Event {
  const e = new MouseEvent(tipo, { clientX: x, clientY: y, bubbles: true });
  Object.defineProperty(e, 'pointerType', { value: pointerType });
  return e;
}

/** Caja fija de 200×100 en el origen para que las cuentas del puntero den números claros. */
function caja(el: HTMLElement): void {
  el.getBoundingClientRect = () => ({ left: 0, top: 0, width: 200, height: 100, right: 200, bottom: 100, x: 0, y: 0, toJSON: () => ({}) });
}

function crear<T>(tipo: Type<T>, entradas: Record<string, unknown> = {}) {
  const ficha = TestBed.createComponent(tipo);
  for (const [k, v] of Object.entries(entradas)) ficha.componentRef.setInput(k, v);
  ficha.detectChanges();
  TestBed.tick();
  return { ficha, raiz: ficha.nativeElement as HTMLElement };
}

const pausar = () => TestBed.inject(MovimientoService).alternar();

@Component({
  imports: [CintaComponent],
  template: `<app-cinta etiqueta="Aliados" [duracion]="30"
    ><ul>
      @for (a of aliados(); track a) {
        <li [id]="'aliado-' + a">{{ a }}</li>
      }
    </ul></app-cinta
  >`,
})
class ConCinta {
  aliados = signal(['Banco A', 'Cooperativa B']);
}

@Component({
  imports: [ParallaxPunteroDirective],
  template: `<div appParallaxPuntero="20"><i data-profundidad="1"></i><b data-profundidad="0.5"></b></div>`,
})
class ConParallax {}

@Component({
  imports: [FlotarDirective],
  template: `<span appFlotar [retraso]="0.4" [alto]="8">Chip</span>`,
})
class ConFlotar {}

@Component({
  imports: [TarjetasApiladasComponent],
  template: `<app-tarjetas-apiladas><section>1</section><section>2</section><section>3</section></app-tarjetas-apiladas>`,
})
class ConTarjetas {}

describe('Kit Fancy: bloques', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.removeItem('financeup_movimiento_pausado');
    document.documentElement.classList.remove('sin-movimiento');
  });

  describe('cinta', () => {
    it('es una región con nombre y su copia no se lee, no recibe foco ni repite ids', () => {
      entorno();
      const { raiz } = crear(ConCinta);
      const cinta = raiz.querySelector('app-cinta')!;
      expect(cinta.getAttribute('role')).toBe('region');
      expect(cinta.getAttribute('aria-label')).toBe('Aliados');
      expect((cinta as HTMLElement).style.getPropertyValue('--cinta-duracion')).toBe('30s');
      const copia = cinta.querySelector('.cinta__copia')!;
      expect(copia.getAttribute('aria-hidden')).toBe('true');
      expect(copia.hasAttribute('inert')).toBe(true);
      expect(copia.textContent).toContain('Cooperativa B');
      expect(copia.querySelector('[id]')).toBeNull();
      expect(raiz.querySelectorAll('#aliado-Banco\\ A')).toHaveLength(1);
    });

    it('rehace la copia cuando cambia el contenido', async () => {
      entorno();
      const { ficha, raiz } = crear(ConCinta);
      ficha.componentInstance.aliados.update((a) => [...a, 'Fintech C']);
      ficha.detectChanges();
      await vi.waitFor(() => expect(raiz.querySelector('.cinta__copia')?.textContent).toContain('Fintech C'));
    });
  });

  describe('parallax con el puntero', () => {
    it('mueve cada capa según su profundidad y la suelta al salir', () => {
      entorno({ rafInmediato: true });
      const { raiz } = crear(ConParallax);
      const host = raiz.querySelector<HTMLElement>('[appParallaxPuntero]')!;
      caja(host);
      host.dispatchEvent(puntero('pointermove', 200, 100));
      expect(host.querySelector<HTMLElement>('i')!.style.translate).toBe('10.0px 10.0px');
      expect(host.querySelector<HTMLElement>('b')!.style.translate).toBe('5.0px 5.0px');
      host.dispatchEvent(puntero('pointerleave', 0, 0));
      expect(host.querySelector<HTMLElement>('i')!.style.translate).toBe('');
    });

    it('no reacciona al tacto ni con la pausa global', () => {
      entorno({ rafInmediato: true });
      const { raiz } = crear(ConParallax);
      const host = raiz.querySelector<HTMLElement>('[appParallaxPuntero]')!;
      caja(host);
      host.dispatchEvent(puntero('pointermove', 200, 100, 'touch'));
      expect(host.querySelector<HTMLElement>('i')!.style.translate).toBe('');
      pausar();
      host.dispatchEvent(puntero('pointermove', 200, 100));
      expect(host.querySelector<HTMLElement>('i')!.style.translate).toBe('');
    });
  });

  it('flotar pone la clase y sus variables', () => {
    entorno();
    const { raiz } = crear(ConFlotar);
    const chip = raiz.querySelector<HTMLElement>('span')!;
    expect(chip.classList.contains('flotar')).toBe(true);
    expect(chip.style.getPropertyValue('--flotar-retraso')).toBe('0.4s');
    expect(chip.style.getPropertyValue('--flotar-alto')).toBe('8px');
  });

  describe('medio entre texto', () => {
    it('deja la frase completa y la imagen decorativa', () => {
      entorno({ observador: true });
      const { raiz } = crear(MedioEntreTextoComponent, { antes: 'Aprende', despues: 'a tu ritmo.', src: '/a.webp' });
      expect(raiz.textContent?.replace(/\s+/g, ' ').trim()).toBe('Aprende a tu ritmo.');
      expect(raiz.querySelector('img')?.getAttribute('alt')).toBe('');
      expect(raiz.classList.contains('por-entrar')).toBe(true);
    });

    it('sin movimiento ya está abierta', () => {
      entorno({ observador: true });
      pausar();
      const { raiz } = crear(MedioEntreTextoComponent, { antes: 'A', despues: 'B', src: '/a.webp', alt: 'Portada' });
      expect(raiz.classList.contains('por-entrar')).toBe(false);
      expect(raiz.querySelector('img')?.getAttribute('alt')).toBe('Portada');
    });

    it('si la imagen no carga quita el hueco y vuelve a probar con otra', () => {
      entorno({ observador: true });
      const { ficha, raiz } = crear(MedioEntreTextoComponent, { antes: 'Aprende', despues: 'y listo.', src: '/rota.jpg' });
      raiz.querySelector('img')!.dispatchEvent(new Event('error'));
      ficha.detectChanges();
      expect(raiz.querySelector('.met__medio')).toBeNull();
      expect(raiz.textContent?.replace(/\s+/g, ' ').trim()).toBe('Aprende y listo.');

      ficha.componentRef.setInput('src', '/a.webp');
      ficha.detectChanges();
      expect(raiz.querySelector('img')?.getAttribute('src')).toBe('/a.webp');
    });
  });

  describe('línea elástica', () => {
    it('es decorativa y se curva hacia el cursor', () => {
      entorno();
      const { ficha, raiz } = crear(LineaElasticaComponent);
      caja(raiz);
      expect(raiz.getAttribute('aria-hidden')).toBe('true');
      raiz.dispatchEvent(puntero('pointermove', 100, 60));
      ficha.detectChanges();
      expect(raiz.querySelector('path')?.getAttribute('d')).toBe('M 0 40 Q 500.0 80.0 1000 40');
    });

    it('con el tacto no se mueve y con la pausa vuelve recta al salir', () => {
      entorno();
      const { ficha, raiz } = crear(LineaElasticaComponent);
      caja(raiz);
      raiz.dispatchEvent(puntero('pointermove', 100, 60, 'touch'));
      ficha.detectChanges();
      expect(raiz.querySelector('path')?.getAttribute('d')).toBe('M 0 40 Q 500 40 1000 40');
      raiz.dispatchEvent(puntero('pointermove', 100, 60));
      pausar();
      raiz.dispatchEvent(puntero('pointerleave', 0, 0));
      ficha.detectChanges();
      expect(raiz.querySelector('path')?.getAttribute('d')).toBe('M 0 40 Q 500.0 40.0 1000 40');
    });
  });

  describe('tarjetas apiladas', () => {
    it('numera las tarjetas y solo se activa con movimiento permitido', () => {
      entorno();
      const { ficha, raiz } = crear(ConTarjetas);
      const apiladas = raiz.querySelector('app-tarjetas-apiladas')!;
      const tarjetas = apiladas.querySelectorAll<HTMLElement>('section');
      expect([...tarjetas].map((t) => t.style.getPropertyValue('--ta-i'))).toEqual(['0', '1', '2']);
      expect(apiladas.classList.contains('ta--activo')).toBe(true);
      pausar();
      ficha.detectChanges();
      TestBed.tick();
      expect(apiladas.classList.contains('ta--activo')).toBe(false);
    });
  });
});
