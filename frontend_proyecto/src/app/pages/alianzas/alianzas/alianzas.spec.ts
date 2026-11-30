import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { API_URL } from '../../../services/api';
import { AlianzasComponent } from './alianzas';

describe('AlianzasComponent', () => {
  afterEach(() => sessionStorage.removeItem('financeup_user'));

  it('muestra el esqueleto hasta que termina la petición y ofrece reintentar si falla', async () => {
    sessionStorage.setItem('financeup_user', JSON.stringify({ id: 1, rol: 'user' }));

    TestBed.configureTestingModule({
      imports: [AlianzasComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    const fixture = TestBed.createComponent(AlianzasComponent);
    const http = TestBed.inject(HttpTestingController);
    await fixture.whenStable();

    const raiz: HTMLElement = fixture.nativeElement;
    expect(raiz.querySelector('[aria-busy="true"] app-esqueleto')).not.toBeNull();
    expect(raiz.querySelector('.mis-solicitudes tbody[aria-busy="true"] app-esqueleto')).not.toBeNull();
    http.expectOne(`${API_URL}/solicitud-credito/usuario/1`).flush([]);
    http.expectOne(`${API_URL}/ofertas`).flush(
      { error: 'Servicio temporalmente no disponible.' },
      { status: 502, statusText: 'Bad Gateway' },
    );
    await fixture.whenStable();

    expect(raiz.querySelector('[aria-busy="true"]')).toBeNull();
    expect(raiz.textContent).toContain('No pudimos cargar los productos');
    http.verify();
  });
});
