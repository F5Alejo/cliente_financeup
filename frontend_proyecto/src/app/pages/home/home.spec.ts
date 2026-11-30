import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { API_URL } from '../../services/api';
import { HomeComponent } from './home';

const CLAVE_PAUSA = 'financeup_inicio_movimiento_pausado';
const CLASE_PAUSA = 'sin-movimiento';

describe('HomeComponent', () => {
  beforeEach(() => {
    window.localStorage.setItem(CLAVE_PAUSA, 'true');
    TestBed.configureTestingModule({
      imports: [HomeComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
  });

  afterEach(() => {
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
    const franja = raiz.querySelector('[aria-label="Módulos de FinanceUp"]');
    expect(Array.from(franja!.querySelectorAll('li'), (item) => item.textContent?.trim())).toEqual([
      'Finanzas',
      'Educación',
      'Alianzas',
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
    const franja = raiz.querySelector('[aria-label="Entidades aliadas"]');
    expect(franja?.querySelectorAll('li')).toHaveLength(1);
    expect(franja?.textContent).toContain('Entidad de prueba');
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
    expect(titular?.textContent?.replace(/\s+/g, ' ').trim()).toBe('Tus finanzas, hacia arriba.');
    expect(titular?.querySelectorAll('.hero-palabra:not([style])')).toHaveLength(4);
    expect(document.documentElement.classList.contains(CLASE_PAUSA)).toBe(true);
    fixture.destroy();
    expect(document.documentElement.classList.contains(CLASE_PAUSA)).toBe(true);
    expect(window.localStorage.getItem(CLAVE_PAUSA)).toBe('true');
    http.verify();
  });
});
