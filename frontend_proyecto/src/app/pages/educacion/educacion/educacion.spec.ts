import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { API_URL } from '../../../services/api';
import { EducacionComponent } from './educacion';

describe('EducacionComponent', () => {
  it('muestra el esqueleto hasta que termina la petición y ofrece reintentar si falla', async () => {
    TestBed.configureTestingModule({
      imports: [EducacionComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    const fixture = TestBed.createComponent(EducacionComponent);
    const http = TestBed.inject(HttpTestingController);
    await fixture.whenStable();

    const raiz: HTMLElement = fixture.nativeElement;
    expect(raiz.querySelector('[aria-busy="true"] app-esqueleto')).not.toBeNull();
    http.expectOne(`${API_URL}/cursos`).flush(
      { error: 'Servicio temporalmente no disponible.' },
      { status: 502, statusText: 'Bad Gateway' },
    );
    await fixture.whenStable();

    expect(raiz.querySelector('[aria-busy="true"]')).toBeNull();
    expect(raiz.textContent).toContain('No pudimos cargar los cursos');
    http.verify();
  });
});
