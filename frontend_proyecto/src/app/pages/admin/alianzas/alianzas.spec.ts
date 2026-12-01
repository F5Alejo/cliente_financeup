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

  it.each([0, null])('conserva la tasa %s y las condiciones de ahorro al editar', (tasa) => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { puede: () => true } },
      ],
    });
    const panel = TestBed.createComponent(AdminAlianzasComponent).componentInstance;
    const http = TestBed.inject(HttpTestingController);
    http.expectOne(`${API_URL}/ofertas`).flush([{
      id: 10, slug: 'ahorro-plus', id_aliado: 2, aliado: 'Aliado', categoria: 'Cuenta de ahorro',
      familia: 'ahorro', beneficio: 'cashback', tasa_desde: tasa, monto_minimo: 0, monto_maximo: 0,
      plazo_minimo: 0, plazo_maximo: 0,
    }]);
    http.expectOne(`${API_URL}/admin/aliados`).flush([]);
    http.expectOne(`${API_URL}/admin/solicitudes-credito`).flush([]);
    panel.abrirFormulario(panel.ofertas()[0]);
    expect(panel.formulario.valid).toBe(true);
    panel.guardar();
    const peticion = http.expectOne(`${API_URL}/admin/ofertas/10`);
    expect(peticion.request.method).toBe('PUT');
    expect(peticion.request.body).toMatchObject({
      beneficio: 'cashback', tasa_desde: tasa, monto_minimo: 0, monto_maximo: 0,
      plazo_minimo: 0, plazo_maximo: 0,
    });
    peticion.flush({ id: 10 });
    http.expectOne(`${API_URL}/ofertas`).flush([]);
    http.verify();
  });
});
