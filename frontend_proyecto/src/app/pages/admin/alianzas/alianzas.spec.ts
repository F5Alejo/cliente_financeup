import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_URL } from '../../../services/api';
import { AuthService } from '../../../services/auth';
import { AdminAlianzasComponent } from './alianzas';

describe('AdminAlianzasComponent', () => {
  it('carga las solicitudes por separado y conserva las acciones de quien puede aprobar', () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { puede: (permiso: string) => permiso === 'alianzas.aprobar' } },
      ],
    });
    const fixture = TestBed.createComponent(AdminAlianzasComponent);
    const http = TestBed.inject(HttpTestingController);
    const dom: HTMLElement = fixture.nativeElement;
    http.expectOne(`${API_URL}/ofertas`).flush([]);
    http.expectOne(`${API_URL}/admin/aliados`).flush([]);
    const solicitudes = http.expectOne(`${API_URL}/admin/solicitudes-credito`);
    fixture.componentInstance.vista.set('solicitudes');
    fixture.detectChanges();
    const panel = dom.querySelector('#panel-solicitudes')!;
    expect(panel.querySelector('[aria-busy="true"] app-esqueleto')).toBeTruthy();

    solicitudes.flush([
      { id_solicitud: 1, radicado: 'SOL-01', nombre: 'Ana', estado: 'nuevo', monto: 50000, fecha: '2026-11-23' },
      { id_solicitud: 2, radicado: 'SOL-02', nombre: 'Luis', estado: 'aprobado', monto: 10000, fecha: '2026-11-25' },
    ]);
    fixture.detectChanges();
    expect(panel.textContent).toContain('En estudio');
    expect(panel.querySelector('[aria-label="Decidir la solicitud SOL-01"]')).toBeTruthy();
    expect(panel.querySelector('[aria-label="Decidir la solicitud SOL-02"]')).toBeNull();
    http.verify();
  });
});
