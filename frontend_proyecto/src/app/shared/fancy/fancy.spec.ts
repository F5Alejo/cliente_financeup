import { Component, signal, Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { MovimientoService } from '../movimiento/movimiento.service';
import { CambioScrollComponent } from './cambio-scroll';
import { CorteVerticalComponent } from './corte-vertical';
import { LetrasCambioComponent } from './letras-cambio';
import { MaquinaEscribirComponent } from './maquina-escribir';
import { PesoLetraComponent } from './peso-letra';
import { ResaltadorDirective } from './resaltador.directive';
import { RevueltoComponent } from './revuelto';
import { TextoEnRutaComponent } from './texto-en-ruta';
import { TextoProximidadComponent } from './texto-proximidad';
import { TextoRotaComponent } from './texto-rota';
import { partir } from './texto-partido';

let alCruzar: ((e: Partial<IntersectionObserverEntry>[]) => void) | undefined;

/** Simula el entorno: movimiento reducido, puntero fino e IntersectionObserver. */
function entorno(o: { reducido?: boolean; fino?: boolean; observador?: boolean } = {}): void {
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
          constructor(cb: (e: Partial<IntersectionObserverEntry>[]) => void) {
            alCruzar = cb;
          }
          observe = vi.fn();
          disconnect = vi.fn();
        }
      : undefined,
  );
}

function crear<T>(tipo: Type<T>, entradas: Record<string, unknown>) {
  const ficha = TestBed.createComponent(tipo);
  for (const [k, v] of Object.entries(entradas)) ficha.componentRef.setInput(k, v);
  ficha.detectChanges();
  return { ficha, raiz: ficha.nativeElement as HTMLElement };
}

const oculto = (raiz: HTMLElement) => raiz.querySelector('.visualmente-oculto')?.textContent;
const pausar = () => TestBed.inject(MovimientoService).alternar();

describe('Kit Fancy', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    alCruzar = undefined;
    localStorage.removeItem('financeup_movimiento_pausado');
    document.documentElement.classList.remove('sin-movimiento');
  });

  it('partir respeta los grafemas y numera las letras en orden global', () => {
    const p = partir('Año  nuevo');
    expect(p.map((x) => x.texto)).toEqual(['Año', 'nuevo']);
    expect(p[1].letras[0]).toEqual({ c: 'n', i: 3 });
  });

  describe('corte vertical', () => {
    it('por palabra conserva el texto tal cual y escalona con --i', () => {
      entorno({ observador: true });
      const { raiz } = crear(CorteVerticalComponent, { texto: 'Tu plata, en orden.', desde: 2 });
      expect(raiz.textContent?.replace(/\s+/g, ' ').trim()).toBe('Tu plata, en orden.');
      const piezas = raiz.querySelectorAll<HTMLElement>('.cv__pieza');
      expect(piezas[0].style.getPropertyValue('--i')).toBe('2');
      expect(raiz.classList.contains('por-entrar')).toBe(true);
      alCruzar!([{ isIntersecting: true }]);
      expect(raiz.classList.contains('con-entrada')).toBe(true);
    });

    it('por letra da el texto completo al lector y esconde las letras', () => {
      entorno();
      const { raiz } = crear(CorteVerticalComponent, { texto: 'Hola', por: 'letra' });
      expect(oculto(raiz)).toBe('Hola');
      expect(raiz.querySelector('[aria-hidden="true"]')?.querySelectorAll('.cv__pieza').length).toBe(4);
    });
  });

  describe('texto que rota', () => {
    it('recorre las palabras una vez al entrar y se queda en la última', () => {
      vi.useFakeTimers();
      entorno({ observador: true });
      const { ficha, raiz } = crear(TextoRotaComponent, { palabras: ['ahorrar', 'invertir', 'crecer'], intervalo: 100 });
      expect(oculto(raiz)).toBe('crecer');
      alCruzar!([{ isIntersecting: true }]);
      vi.advanceTimersByTime(100);
      expect(ficha.componentInstance.indice()).toBe(1);
      vi.advanceTimersByTime(1000);
      expect(ficha.componentInstance.indice()).toBe(2);
    });

    it('con leer, el lector oye la frase completa y no solo la palabra final', () => {
      entorno({ observador: true });
      const { raiz } = crear(TextoRotaComponent, { palabras: ['ahorrar', 'invertir'], leer: 'ahorrar e invertir' });
      expect(oculto(raiz)).toBe('ahorrar e invertir');
    });

    it('sin movimiento muestra la palabra final', () => {
      entorno({ reducido: true });
      const { ficha } = crear(TextoRotaComponent, { palabras: ['a', 'b'] });
      TestBed.tick();
      expect(ficha.componentInstance.indice()).toBe(1);
    });
  });

  describe('letras que cambian', () => {
    @Component({
      imports: [LetrasCambioComponent],
      template: `<a href="#"><app-letras-cambio texto="Educación" [modo]="modo()" /></a>`,
    })
    class Enlace {
      modo = signal<'vertical' | 'aleatorio' | '3d'>('vertical');
    }

    function crearEnlace() {
      const ficha = TestBed.createComponent(Enlace);
      ficha.detectChanges();
      TestBed.tick();
      const raiz: HTMLElement = ficha.nativeElement;
      return { ficha, enlace: raiz.querySelector('a')!, pieza: raiz.querySelector('app-letras-cambio')! };
    }

    const pasar = (el: Element, pointerType = 'mouse') =>
      el.dispatchEvent(Object.assign(new Event('pointerenter'), { pointerType }));

    it('se activa al pasar el cursor por el enlace y el lector oye la palabra', () => {
      entorno();
      const { ficha, enlace, pieza } = crearEnlace();
      expect(enlace.querySelector('.visualmente-oculto')?.textContent).toBe('Educación');
      pasar(enlace);
      ficha.detectChanges();
      expect(pieza.classList.contains('lc--activo')).toBe(true);
      expect(pieza.classList.contains('lc--vertical')).toBe(true);
      enlace.dispatchEvent(new Event('pointerleave'));
      ficha.detectChanges();
      expect(pieza.classList.contains('lc--activo')).toBe(false);
    });

    it('no se activa con el dedo ni con la pausa', () => {
      entorno();
      const { ficha, enlace, pieza } = crearEnlace();
      pasar(enlace, 'touch');
      pausar();
      pasar(enlace);
      ficha.detectChanges();
      expect(pieza.classList.contains('lc--activo')).toBe(false);
    });

    it('en modo aleatorio el orden es una permutación de las letras', () => {
      entorno();
      const { raiz } = crear(LetrasCambioComponent, { texto: 'Ingresar', modo: 'aleatorio' });
      const orden = [...raiz.querySelectorAll<HTMLElement>('.lc__letra')].map((l) => +l.style.getPropertyValue('--i'));
      expect([...orden].sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    });
  });

  it('proximidad: cambia el peso de las letras cercanas al cursor', () => {
    entorno();
    vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => (f(0), 1));
    @Component({
      imports: [TextoProximidadComponent],
      template: `<h1><app-texto-proximidad texto="Hola" [pesoBase]="800" [pesoCerca]="400" /></h1>`,
    })
    class Titulo {}
    const ficha = TestBed.createComponent(Titulo);
    ficha.detectChanges();
    TestBed.tick();
    const h1: HTMLElement = ficha.nativeElement.querySelector('h1');
    expect(h1.querySelector('.visualmente-oculto')?.textContent).toBe('Hola');
    h1.dispatchEvent(Object.assign(new Event('pointermove'), { pointerType: 'mouse', clientX: 0, clientY: 0 }));
    const primera = h1.querySelector<HTMLElement>('.tp__letra')!;
    expect(primera.style.getPropertyValue('--tp-peso')).toBe('400');
    h1.dispatchEvent(new Event('pointerleave'));
    expect(primera.style.getPropertyValue('--tp-peso')).toBe('');
  });

  it('peso por letra: texto completo para el lector y una pieza por letra', () => {
    entorno();
    const { raiz } = crear(PesoLetraComponent, { texto: 'Empieza hoy.' });
    expect(oculto(raiz)).toBe('Empieza hoy.');
    expect(raiz.querySelectorAll('.pl__letra').length).toBe(11);
  });

  it('cambio con scroll: una tira por dígito que termina en su valor', () => {
    entorno();
    const { raiz } = crear(CambioScrollComponent, { texto: '02' });
    expect(oculto(raiz)).toBe('02');
    const tiras = [...raiz.querySelectorAll('.cs__tira')].map((t) => t.textContent?.replace(/\s/g, ''));
    expect(tiras).toEqual(['90', '012']);
  });

  describe('máquina de escribir', () => {
    it('escribe, borra, pasa al siguiente y deja escrito el último', () => {
      vi.useFakeTimers();
      entorno({ observador: true });
      const { ficha, raiz } = crear(MaquinaEscribirComponent, { textos: ['ab', 'cd'], velocidad: 10, pausa: 50 });
      expect(oculto(raiz)).toBe('cd');
      alCruzar!([{ isIntersecting: true }]);
      vi.advanceTimersByTime(15);
      expect(ficha.componentInstance.visible()).toBe('a');
      vi.advanceTimersByTime(2000);
      expect(ficha.componentInstance.visible()).toBe('cd');
      expect(ficha.componentInstance.listo()).toBe(true);
    });

    it('sin movimiento escribe el último de una vez', () => {
      entorno({ reducido: true });
      const { ficha } = crear(MaquinaEscribirComponent, { textos: ['ab', 'cd'] });
      TestBed.tick();
      expect(ficha.componentInstance.visible()).toBe('cd');
    });
  });

  describe('revuelto', () => {
    it('al entrar revuelve y termina en el texto exacto', () => {
      vi.useFakeTimers();
      entorno({ observador: true });
      const { ficha, raiz } = crear(RevueltoComponent, { texto: 'FU-2026', duracion: 200 });
      expect(ficha.componentInstance.visible()).toBe('FU-2026');
      alCruzar!([{ isIntersecting: true }]);
      vi.advanceTimersByTime(40);
      expect(ficha.componentInstance.visible()).toHaveLength(7);
      vi.advanceTimersByTime(400);
      expect(ficha.componentInstance.visible()).toBe('FU-2026');
      expect(oculto(raiz)).toBe('FU-2026');
    });
  });

  it('resaltador manual se pinta cuando resaltado es true', () => {
    entorno();
    @Component({
      imports: [ResaltadorDirective],
      template: `<p appResaltador disparo="manual" [resaltado]="on()">nuevo</p>`,
    })
    class Fila {
      on = signal(false);
    }
    const ficha = TestBed.createComponent(Fila);
    ficha.detectChanges();
    const p: HTMLElement = ficha.nativeElement.querySelector('p');
    expect(p.classList.contains('resaltador')).toBe(true);
    expect(p.classList.contains('resaltado')).toBe(false);
    ficha.componentInstance.on.set(true);
    ficha.detectChanges();
    expect(p.classList.contains('resaltado')).toBe(true);
  });

  it('texto en ruta: nombre accesible y posición final sin movimiento', () => {
    entorno({ reducido: true });
    const { raiz } = crear(TextoEnRutaComponent, { texto: 'el horizonte son tus datos' });
    TestBed.tick();
    expect(raiz.querySelector('svg')?.getAttribute('aria-label')).toBe('el horizonte son tus datos');
    expect(raiz.querySelector('textPath')?.getAttribute('startOffset')).toBe('8%');
  });
});
