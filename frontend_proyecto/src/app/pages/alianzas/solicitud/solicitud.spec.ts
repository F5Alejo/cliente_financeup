import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { API_URL } from '../../../services/api';
import { SolicitudComponent } from './solicitud';

describe('SolicitudComponent', () => {
  it('muestra el esqueleto hasta que termina la petición y ofrece reintentar si falla', async () => {
    TestBed.configureTestingModule({
      imports: [SolicitudComponent],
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
    const fixture = TestBed.createComponent(SolicitudComponent);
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
    expect(raiz.textContent).toContain('No podemos abrir esa solicitud');

    fixture.componentInstance.cargarProducto();
    http.expectOne(`${API_URL}/ofertas/7`).flush({
      id: 7, slug: 'fintech-luz', aliado: 'Fintech Luz', categoria: 'Tarjeta digital',
      documentos: ['Documento de identidad'], tasa_desde: null, monto_maximo: 0, plazo_maximo: 0,
    });
    await fixture.whenStable();
    const resumen = raiz.querySelector('aside[aria-label="Resumen del producto"]');
    expect(resumen?.querySelector('h2')?.textContent).toBe('Ten a la mano');
    expect(resumen?.querySelector('.resumen__datos')?.textContent).not.toContain('Tasa');
    http.verify();
  });
});
