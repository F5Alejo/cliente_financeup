import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_URL } from '../../../services/api';
import { AdminReportesComponent } from './reportes';

describe('AdminReportesComponent', () => {
  it('muestra la etiqueta del periodo cuando el tipo de reporte usa fechas', async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const fixture = TestBed.createComponent(AdminReportesComponent);
    const http = TestBed.inject(HttpTestingController);
    for (const peticion of http.match((req) => req.url.startsWith(API_URL))) {
      peticion.flush(peticion.request.url.endsWith('/admin/finanzas') ? {} : []);
    }
    await fixture.whenStable();

    const raiz: HTMLElement = fixture.nativeElement;
    const etiqueta = raiz.querySelector('label[for="rep-periodo"]');
    expect(etiqueta?.textContent).toBe('Periodo');
    expect(etiqueta?.classList.contains('sr-only')).toBe(false);
    fixture.componentInstance.tema.set('pqr');
    await fixture.whenStable();
    expect(raiz.querySelector('#rep-periodo')).toBeNull();
    http.verify();
  });
});
