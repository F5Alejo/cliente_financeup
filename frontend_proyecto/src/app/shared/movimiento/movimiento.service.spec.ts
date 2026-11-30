import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { MovimientoService } from './movimiento.service';

const CLAVE = 'financeup_movimiento_pausado';
const CLAVE_VIEJA = 'financeup_inicio_movimiento_pausado';

function simularMedios(reducido: boolean): void {
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({ matches: reducido, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
  );
}

describe('MovimientoService', () => {
  beforeEach(() => {
    localStorage.removeItem(CLAVE);
    localStorage.removeItem(CLAVE_VIEJA);
    document.documentElement.classList.remove('sin-movimiento');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    localStorage.removeItem(CLAVE);
    localStorage.removeItem(CLAVE_VIEJA);
    document.documentElement.classList.remove('sin-movimiento');
  });

  it('lee la pausa guardada y la clave vieja de la home', () => {
    simularMedios(false);
    localStorage.setItem(CLAVE_VIEJA, 'true');
    const servicio = TestBed.inject(MovimientoService);
    expect(servicio.pausado()).toBe(true);
    expect(servicio.permitido()).toBe(false);
    expect(document.documentElement.classList.contains('sin-movimiento')).toBe(true);
  });

  it('alternar guarda la pausa y marca <html>', () => {
    simularMedios(false);
    const servicio = TestBed.inject(MovimientoService);
    expect(servicio.permitido()).toBe(true);
    servicio.alternar();
    expect(localStorage.getItem(CLAVE)).toBe('true');
    expect(document.documentElement.classList.contains('sin-movimiento')).toBe(true);
    servicio.alternar();
    expect(localStorage.getItem(CLAVE)).toBe('false');
    expect(document.documentElement.classList.contains('sin-movimiento')).toBe(false);
  });

  it('permitido es falso con movimiento reducido', () => {
    simularMedios(true);
    const servicio = TestBed.inject(MovimientoService);
    expect(servicio.reducido()).toBe(true);
    expect(servicio.permitido()).toBe(false);
  });

  it('funciona si localStorage lanza error', () => {
    simularMedios(false);
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('bloqueado');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('bloqueado');
    });
    const servicio = TestBed.inject(MovimientoService);
    expect(servicio.pausado()).toBe(false);
    expect(() => servicio.alternar()).not.toThrow();
    expect(servicio.pausado()).toBe(true);
  });
});
