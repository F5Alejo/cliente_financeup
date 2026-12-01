import { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { ColumnasComponent } from './columnas';
import { GraficaLineaComponent } from './grafica-linea';
import { BarraPartesComponent } from './barra-partes';
import { MedidorComponent } from './medidor';
import { HorizonteComponent } from './horizonte';
import { BandaSeccionComponent } from '../components/banda-seccion/banda-seccion';

let alCruzar: ((entradas: Partial<IntersectionObserverEntry>[]) => void) | undefined;

function conObservador(): void {
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(cb: (e: Partial<IntersectionObserverEntry>[]) => void) {
        alCruzar = cb;
      }
      observe = vi.fn();
      disconnect = vi.fn();
    },
  );
}

function crear<T>(tipo: Type<T>, entradas: Record<string, unknown>) {
  const ficha = TestBed.createComponent(tipo);
  for (const [clave, valor] of Object.entries(entradas)) ficha.componentRef.setInput(clave, valor);
  ficha.detectChanges();
  return { ficha, raiz: ficha.nativeElement as HTMLElement };
}

const indices = (nodos: NodeListOf<HTMLElement>) => [...nodos].map((n) => n.style.getPropertyValue('--i'));

describe('Gráficas en movimiento', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    alCruzar = undefined;
  });

  it('columnas: cada grupo lleva su índice en --i y el actual su clase', () => {
    const { raiz } = crear(ColumnasComponent, {
      etiquetas: ['ene', 'feb', 'mar'],
      series: [{ nombre: 'Ingresos', valores: [1, 2, 3] }],
      titulo: 'Ingresos',
    });
    expect(indices(raiz.querySelectorAll('.col__grupo'))).toEqual(['0', '1', '2']);
    expect(raiz.querySelector('.col__grupo:last-child')?.classList.contains('col__grupo--actual')).toBe(true);
    expect(raiz.querySelector('.col__lienzo')?.classList.contains('tarjeta-foco')).toBe(true);
  });

  it('columnas: cambiar las series después de entrar no vuelve a por-entrar', () => {
    conObservador();
    const { ficha, raiz } = crear(ColumnasComponent, {
      etiquetas: ['ene', 'feb'],
      series: [{ nombre: 'Ingresos', valores: [1, 2] }],
      titulo: 'Ingresos',
    });
    expect(raiz.classList.contains('por-entrar')).toBe(true);
    alCruzar!([{ isIntersecting: true }]);
    ficha.componentRef.setInput('series', [{ nombre: 'Ingresos', valores: [5, 9] }]);
    ficha.detectChanges();
    expect(raiz.classList.contains('por-entrar')).toBe(false);
    expect(raiz.classList.contains('con-entrada')).toBe(true);
  });

  it('columnas: el tooltip cuenta con el formato de la gráfica', () => {
    const { ficha, raiz } = crear(ColumnasComponent, {
      etiquetas: ['ene', 'feb'],
      series: [{ nombre: 'Tasa', valores: [3, 14] }],
      titulo: 'Tasa',
      formato: (n: number) => `${n} %`,
    });
    ficha.componentInstance.activo.set(1);
    ficha.detectChanges();
    expect(raiz.querySelector('.col__tip app-cifra-animada .visualmente-oculto')?.textContent).toBe('14 %');
  });

  it('línea: el trazo declara pathLength 1 y el lienzo lleva brillo', () => {
    const { raiz } = crear(GraficaLineaComponent, {
      puntos: [
        { etiqueta: 'ene', valor: 1 },
        { etiqueta: 'feb', valor: 3 },
      ],
      titulo: 'Saldo',
    });
    expect(raiz.querySelector('polyline')?.getAttribute('pathLength')).toBe('1');
    expect(raiz.querySelector('.linea__lienzo')?.classList.contains('tarjeta-foco')).toBe(true);
  });

  it('partes: cada bloque lleva su índice en --i', () => {
    const { raiz } = crear(BarraPartesComponent, {
      datos: [
        { etiqueta: 'Comida', valor: 5 },
        { etiqueta: 'Casa', valor: 9 },
      ],
      titulo: 'Gastos',
    });
    expect(indices(raiz.querySelectorAll('.partes__bloque'))).toEqual(['0', '1']);
  });

  it('medidor: cada tramo lleva --i y sin observador queda en vista', () => {
    const { raiz } = crear(MedidorComponent, { valor: 5, maximo: 10, etiqueta: 'Avance' });
    const tramos = raiz.querySelectorAll<HTMLElement>('i');
    expect(tramos.length).toBe(24);
    expect(tramos[23].style.getPropertyValue('--i')).toBe('23');
    expect(raiz.classList.contains('en-vista')).toBe(true);
  });

  it('horizonte: cada barra lleva --i', () => {
    const { raiz } = crear(HorizonteComponent, { serie: [1, 2, 3], etiqueta: 'Saldo' });
    expect(indices(raiz.querySelectorAll('i'))).toEqual(['0', '1', '2']);
  });

  it('banda: el horizonte y el título llevan su nombre de transición', () => {
    const { raiz } = crear(BandaSeccionComponent, { titulo: 'Educación' });
    document.body.append(raiz);
    const horizonte = raiz.querySelector('.banda__horizonte')!;
    expect(getComputedStyle(horizonte).getPropertyValue('view-transition-name')).toBe('fu-horizonte');
    expect(getComputedStyle(raiz.querySelector('.banda__titulo')!).getPropertyValue('view-transition-name')).toBe(
      'fu-banda-titulo',
    );
    expect(raiz.querySelectorAll<HTMLElement>('.banda__horizonte span')[39].style.getPropertyValue('--i')).toBe('39');
    raiz.remove();
  });
});
