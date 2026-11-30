import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { API_URL } from '../../services/api';
import { HomeComponent } from './home';

const CLAVE_PAUSA = 'financeup_inicio_movimiento_pausado';
const CLASE_PAUSA = 'sin-movimiento';

/** Lo que se lee de la cinta: el grupo original, sin la copia que la hace correr. */
const itemsCinta = (raiz: HTMLElement, nombre: string) =>
  Array.from(
    raiz.querySelectorAll(`[aria-label="${nombre}"] .cinta__grupo:not(.cinta__copia) li`),
    (item) => item.textContent?.trim(),
  );

describe('HomeComponent', () => {
  beforeEach(() => {
    // jsdom no trae matchMedia; GSAP lo usa para las tarjetas apiladas.
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
    );
    window.localStorage.setItem(CLAVE_PAUSA, 'true');
    TestBed.configureTestingModule({
      imports: [HomeComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    window.localStorage.removeItem(CLAVE_PAUSA);
    window.localStorage.removeItem('financeup_movimiento_pausado');
    document.documentElement.classList.remove(CLASE_PAUSA);
  });

  it('presenta los módulos cuando el MID devuelve un catálogo vacío', async () => {
    const fixture = TestBed.createComponent(HomeComponent);
    const http = TestBed.inject(HttpTestingController);
    http.expectOne(`${API_URL}/cursos`).flush([]);
    http.expectOne(`${API_URL}/ofertas`).flush([]);
    await fixture.whenStable();

    const raiz: HTMLElement = fixture.nativeElement;
    expect(itemsCinta(raiz, 'Módulos de FinanceUp')).toEqual([
      'Finanzas',
      'Educación',
      'Alianzas',
      'Certificados',
      'Centro de ayuda',
    ]);
    http.verify();
  });

  it('presenta una vez cada nombre devuelto por el MID y mantiene los enlaces a los productos', async () => {
    const fixture = TestBed.createComponent(HomeComponent);
    const http = TestBed.inject(HttpTestingController);
    http.expectOne(`${API_URL}/cursos`).flush([]);
    http.expectOne(`${API_URL}/ofertas`).flush([
      { id: 5, aliado: 'Entidad de prueba', categoria: 'Crédito' },
      { id: 6, aliado: 'Entidad de prueba', categoria: 'Ahorro' },
      { id: 7, aliado: '', categoria: 'Tarjeta' },
    ]);
    await fixture.whenStable();

    const raiz: HTMLElement = fixture.nativeElement;
    expect(itemsCinta(raiz, 'Entidades aliadas')).toEqual(['Entidad de prueba']);
    expect(raiz.querySelector('.productos a')?.getAttribute('href')).toBe('/alianzas/producto/5');
    http.verify();
  });

  it('restaura la pausa guardada (clave vieja) y la mantiene al salir porque es global', async () => {
    const fixture = TestBed.createComponent(HomeComponent);
    const http = TestBed.inject(HttpTestingController);
    http.expectOne(`${API_URL}/cursos`).flush([]);
    http.expectOne(`${API_URL}/ofertas`).flush([]);
    await fixture.whenStable();

    const raiz: HTMLElement = fixture.nativeElement;
    expect(raiz.querySelector('.pausa')?.getAttribute('aria-pressed')).toBe('true');
    const titular = raiz.querySelector('h1');
    // El lector recibe el titular entero; las letras sueltas van con aria-hidden.
    const leido = Array.from(titular!.querySelectorAll('.visualmente-oculto'), (t) => t.textContent);
    expect(leido.join(' ')).toBe('Tus finanzas, hacia arriba.');
    expect(titular?.querySelectorAll('.tp__palabra:not([style])')).toHaveLength(4);
    expect(document.documentElement.classList.contains(CLASE_PAUSA)).toBe(true);
    fixture.destroy();
    expect(document.documentElement.classList.contains(CLASE_PAUSA)).toBe(true);
    expect(window.localStorage.getItem(CLAVE_PAUSA)).toBe('true');
    http.verify();
  });
});
