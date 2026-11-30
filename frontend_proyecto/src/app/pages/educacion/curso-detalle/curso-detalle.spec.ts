import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { API_URL } from '../../../services/api';
import { AuthService } from '../../../services/auth';
import { CursoDetalleComponent } from './curso-detalle';

describe('CursoDetalleComponent', () => {
  it('muestra el esqueleto hasta que termina la petición y ofrece reintentar si falla', async () => {
    TestBed.configureTestingModule({
      imports: [CursoDetalleComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { obtenerUsuario: () => null } },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: { paramMap: convertToParamMap({ cursoId: 7 }) },
            paramMap: of(convertToParamMap({ cursoId: 7 })),
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(CursoDetalleComponent);
    const http = TestBed.inject(HttpTestingController);
    await fixture.whenStable();

    const raiz: HTMLElement = fixture.nativeElement;
    expect(raiz.querySelector('[aria-busy="true"] app-esqueleto')).not.toBeNull();
    http.expectOne(`${API_URL}/cursos`).flush([]);
    http.expectOne(`${API_URL}/cursos/7`).flush(
      { error: 'Servicio temporalmente no disponible.' },
      { status: 502, statusText: 'Bad Gateway' },
    );
    await fixture.whenStable();

    expect(raiz.querySelector('[aria-busy="true"]')).toBeNull();
    expect(raiz.textContent).toContain('No pudimos abrir este curso');
    http.verify();
  });
});
