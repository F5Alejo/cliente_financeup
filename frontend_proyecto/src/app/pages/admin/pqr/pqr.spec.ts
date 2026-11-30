import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_URL } from '../../../services/api';
import { AdminPqrComponent } from './pqr';

describe('AdminPqrComponent', () => {
  it('el chip Resueltas incluye expedientes cerrados y respeta la prioridad', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(AdminPqrComponent);
    const http = TestBed.inject(HttpTestingController);
    const dom: HTMLElement = fixture.nativeElement;
    http.expectOne(`${API_URL}/admin/pqr`).flush([
      { id_pqr: 1, radicado: 'PQR-01', titulo: 'Consulta', estado: 'Cerrada', prioridad: 'alta' },
      { id_pqr: 2, radicado: 'PQR-02', titulo: 'Sugerencia', estado: 'Resuelta', prioridad: 'media' },
      { id_pqr: 3, radicado: 'PQR-03', titulo: 'Reclamo', estado: 'Abierta', prioridad: 'alta' },
    ]);
    fixture.componentInstance.filtroPrioridad.set('Alta');
    fixture.detectChanges();

    const resueltas = Array.from(dom.querySelectorAll<HTMLButtonElement>('[aria-pressed]'))
      .find((boton) => boton.textContent.includes('Resueltas'))!;
    resueltas.click();
    fixture.detectChanges();
    const filas = dom.querySelectorAll('tbody tr');
    expect(filas).toHaveLength(1);
    expect(filas[0].textContent).toContain('PQR-01');
    expect(resueltas.getAttribute('aria-pressed')).toBe('true');
    http.verify();
  });
});
