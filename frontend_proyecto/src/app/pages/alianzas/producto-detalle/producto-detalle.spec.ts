import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { API_URL } from '../../../services/api';
import { ProductoDetalleComponent } from './producto-detalle';

describe('ProductoDetalleComponent', () => {
  it('muestra el esqueleto hasta que termina la petición y ofrece reintentar si falla', async () => {
    TestBed.configureTestingModule({
      imports: [ProductoDetalleComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: { paramMap: convertToParamMap({ productoId: 7 }) },
            paramMap: of(convertToParamMap({ productoId: 7 })),
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(ProductoDetalleComponent);
    const http = TestBed.inject(HttpTestingController);
    await fixture.whenStable();

    const raiz: HTMLElement = fixture.nativeElement;
    expect(raiz.querySelector('[aria-busy="true"] app-esqueleto')).not.toBeNull();
    http.expectOne(`${API_URL}/ofertas/7`).flush(
      { error: 'Servicio temporalmente no disponible.' },
      { status: 502, statusText: 'Bad Gateway' },
    );
    await fixture.whenStable();

    expect(raiz.querySelector('[aria-busy="true"]')).toBeNull();
    expect(raiz.textContent).toContain('Intentar de nuevo');

    fixture.componentInstance.cargar();
    http.expectOne(`${API_URL}/ofertas/7`).flush({
      id: 7, slug: 'fintech-luz', aliado: 'Fintech Luz', categoria: 'Tarjeta digital',
      promesa: 'Tarjeta para compras', tasa_desde: null, monto_maximo: 0, plazo_maximo: 0,
    });
    await fixture.whenStable();
    expect(raiz.querySelector('main')).toBeNull();
    expect(raiz.querySelector('.condiciones')?.textContent).toContain('Consultar');
    const portada = raiz.querySelector('.lateral__foto');
    expect(portada?.getAttribute('alt')).toBe('');
    expect(portada?.getAttribute('fetchpriority')).toBe('high');
    http.expectOne(`${API_URL}/textos/alianzas`).flush({});
    http.verify();
  });
});
