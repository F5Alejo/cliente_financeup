import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { AlEntrarDirective } from './al-entrar.directive';
import { MovimientoService } from './movimiento.service';

@Component({
  imports: [AlEntrarDirective],
  template: `
    <div class="bloque" appAlEntrar (alEntrar)="entradas = entradas + 1"></div>
    <div class="admin-ui"><div class="dentro" appAlEntrar></div></div>
  `,
})
class Prueba {
  entradas = 0;
}

let alCruzar: ((entradas: Partial<IntersectionObserverEntry>[]) => void) | undefined;
const desconectar = vi.fn();

function simular(opciones: { observador: boolean; reducido?: boolean }): void {
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({
      matches: !!opciones.reducido,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
  if (opciones.observador) {
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(cb: (e: Partial<IntersectionObserverEntry>[]) => void) {
          alCruzar = cb;
        }
        observe = vi.fn();
        disconnect = desconectar;
      },
    );
  } else {
    vi.stubGlobal('IntersectionObserver', undefined);
  }
}

describe('AlEntrarDirective', () => {
  beforeEach(() => {
    alCruzar = undefined;
    desconectar.mockClear();
    localStorage.removeItem('financeup_movimiento_pausado');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.removeItem('financeup_movimiento_pausado');
    document.documentElement.classList.remove('sin-movimiento');
  });

  function crear() {
    const fixture = TestBed.createComponent(Prueba);
    fixture.detectChanges();
    const raiz: HTMLElement = fixture.nativeElement;
    return { fixture, bloque: raiz.querySelector('.bloque')!, dentro: raiz.querySelector('.dentro')! };
  }

  it('sin IntersectionObserver queda en vista de una vez', () => {
    simular({ observador: false });
    const { bloque } = crear();
    expect(bloque.classList.contains('en-vista')).toBe(true);
    expect(bloque.classList.contains('por-entrar')).toBe(false);
  });

  it('dentro de .admin-ui nunca pone por-entrar', () => {
    simular({ observador: true });
    const { dentro } = crear();
    expect(dentro.classList.contains('por-entrar')).toBe(false);
    expect(dentro.classList.contains('en-vista')).toBe(true);
  });

  it('al cruzar el umbral cambia a en-vista y emite alEntrar una sola vez', () => {
    simular({ observador: true });
    const { fixture, bloque } = crear();
    expect(bloque.classList.contains('por-entrar')).toBe(true);
    alCruzar!([{ isIntersecting: false }]);
    expect(bloque.classList.contains('por-entrar')).toBe(true);
    alCruzar!([{ isIntersecting: true }]);
    alCruzar!([{ isIntersecting: true }]);
    expect(bloque.classList.contains('en-vista')).toBe(true);
    expect(bloque.classList.contains('por-entrar')).toBe(false);
    expect(fixture.componentInstance.entradas).toBe(1);
    expect(desconectar).toHaveBeenCalled();
    expect(bloque.classList.contains('con-entrada')).toBe(true);
  });

  it('sin animación no agrega con-entrada', () => {
    simular({ observador: false });
    const { bloque } = crear();
    expect(bloque.classList.contains('en-vista')).toBe(true);
    expect(bloque.classList.contains('con-entrada')).toBe(false);
  });

  it('si al montarse queda dentro del Admin, se muestra sin animar', () => {
    simular({ observador: true });
    const fixture = TestBed.createComponent(Prueba);
    const admin = document.createElement('div');
    admin.className = 'admin-ui';
    document.body.append(admin);
    admin.append(fixture.nativeElement);
    fixture.detectChanges();
    TestBed.tick();
    const bloque: HTMLElement = fixture.nativeElement.querySelector('.bloque');
    expect(bloque.classList.contains('por-entrar')).toBe(false);
    expect(bloque.classList.contains('con-entrada')).toBe(false);
    admin.remove();
  });

  it('con pausa activa no pone por-entrar', () => {
    simular({ observador: true });
    localStorage.setItem('financeup_movimiento_pausado', 'true');
    const { bloque } = crear();
    expect(bloque.classList.contains('por-entrar')).toBe(false);
    expect(bloque.classList.contains('en-vista')).toBe(true);
  });

  it('si se pausa mientras espera pasa a en-vista', () => {
    simular({ observador: true });
    const { fixture, bloque } = crear();
    expect(bloque.classList.contains('por-entrar')).toBe(true);
    TestBed.inject(MovimientoService).alternar();
    fixture.detectChanges();
    TestBed.tick();
    expect(bloque.classList.contains('en-vista')).toBe(true);
    expect(bloque.classList.contains('por-entrar')).toBe(false);
  });
});
