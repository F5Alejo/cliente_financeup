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
    http.match(`${API_URL}/admin/ofertas/retirados`).forEach((p) => p.flush([]));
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
      requisitos_texto: 'Documento', tasa_maxima: 0, familia: 'ahorro', beneficio: 'cashback', tasa_desde: tasa, monto_minimo: 0, monto_maximo: 0,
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
      requisitos: 'Documento', tasa_maxima: 0, beneficio: 'cashback', tasa_desde: tasa, monto_minimo: 0, monto_maximo: 0,
      plazo_minimo: 0, plazo_maximo: 0,
    });
    peticion.flush({ id: 10 });
    http.expectOne(`${API_URL}/ofertas`).flush([]);
    http.match(`${API_URL}/admin/ofertas/retirados`).forEach((p) => p.flush([]));
    http.verify();
  });
  function crearPanel() {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { puede: () => true } },
      ],
    });
    const fixture = TestBed.createComponent(AdminAlianzasComponent);
    const http = TestBed.inject(HttpTestingController);
    http.expectOne(`${API_URL}/ofertas`).flush([{
      id: 10, slug: 'x', id_aliado: 2, aliado: 'Banco Sur', categoria: 'Crédito', familia: 'creditos',
      requisitos_texto: 'Documento', tasa_maxima: 15, plazo_minimo: 1, tasa_desde: 12, monto_maximo: 1000, plazo_maximo: 12, promesa: 'Rápido',
      compatibilidad: 70, url_imagen: '/assets/img/alianzas/ahorro.webp',
    }]);
    http.expectOne(`${API_URL}/admin/aliados`).flush([
      { id: 2, nombre: 'Banco Sur', tipo: 'banco', activo: true },
      { id: 5, nombre: 'Banco Retirado', tipo: 'banco', activo: false },
    ]);
    http.expectOne(`${API_URL}/admin/solicitudes-credito`).flush([]);
    return { fixture, http, panel: fixture.componentInstance, dom: fixture.nativeElement as HTMLElement };
  }

  it('edita la ficha comercial y la imagen, y solo ofrece aliados activos', () => {
    const { fixture, http, panel, dom } = crearPanel();
    panel.abrirFormulario(panel.ofertas()[0]);
    fixture.detectChanges();

    const opciones = [...dom.querySelectorAll<HTMLOptionElement>('#of-aliado option')].map((o) => o.textContent?.trim());
    expect(opciones.some((o) => o?.includes('Banco Retirado'))).toBe(false);
    expect(dom.querySelector<HTMLImageElement>('.imagen-previa')?.getAttribute('src')).toBe('assets/img/alianzas/ahorro.webp');
    expect(dom.querySelector('.imagen-previa')?.getAttribute('alt')).toContain('Crédito');

    panel.formulario.patchValue({ compatibilidad: 150 });
    expect(panel.formulario.invalid).toBe(true);
    panel.formulario.patchValue({ compatibilidad: 95, urlImagen: '/assets/img/alianzas/microcredito.webp' });
    panel.guardar();

    const peticion = http.expectOne(`${API_URL}/admin/ofertas/10`);
    expect(peticion.request.body).toMatchObject({
      promesa: 'Rápido', compatibilidad: 95,
      url_imagen: '/assets/img/alianzas/microcredito.webp',
    });
    peticion.flush({ id: 10 });
    http.expectOne(`${API_URL}/ofertas`).flush([]);
    http.match(`${API_URL}/admin/ofertas/retirados`).forEach((p) => p.flush([]));
    http.verify();
  });

  it('la acción Editar ficha abre el editor de detalles, tarifas y preguntas', () => {
    const { fixture, http, panel, dom } = crearPanel();
    expect(panel.accionesDe(panel.ofertas()[0]).map((a) => a.id)).toContain('ficha');

    panel.alElegirAccion('ficha', panel.ofertas()[0]);
    fixture.detectChanges();
    expect(dom.querySelector('app-editor-ficha')).toBeTruthy();
    http.expectOne(`${API_URL}/admin/ofertas/10/detalles`).flush([]);
    http.expectOne(`${API_URL}/admin/ofertas/10/tarifas`).flush([]);
    http.expectOne(`${API_URL}/admin/ofertas/10/preguntas`).flush([]);
    http.match(`${API_URL}/admin/ofertas/retirados`).forEach((p) => p.flush([]));
    http.verify();
  });

  it('las pestañas de aliados y textos cargan su editor solo al abrirlas', () => {
    const { fixture, http, panel, dom } = crearPanel();
    fixture.detectChanges();
    expect(dom.querySelector('app-editor-aliados')).toBeNull();
    expect(dom.querySelectorAll('[role="tab"]')).toHaveLength(4);

    panel.vista.set('aliados');
    fixture.detectChanges();
    expect(dom.querySelector('#panel-aliados app-editor-aliados')).toBeTruthy();
    expect(dom.querySelector('#panel-aliados')?.textContent).toContain('Banco Retirado');

    panel.vista.set('textos');
    fixture.detectChanges();
    http.expectOne(`${API_URL}/admin/textos/alianzas`).flush([]);
    fixture.detectChanges();
    expect(dom.querySelector('#panel-textos')?.textContent).toContain('migración 14');
    http.match(`${API_URL}/admin/ofertas/retirados`).forEach((p) => p.flush([]));
    http.verify();
  });
});
