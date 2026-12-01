import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { AlianzasService } from '../../../services/alianzas';
import { API_URL } from '../../../services/api';
import { EditorAliadosComponent } from './editor-aliados';

describe('EditorAliadosComponent', () => {
  function crear() {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const http = TestBed.inject(HttpTestingController);
    TestBed.inject(AlianzasService).cargarAliados();
    http.expectOne(`${API_URL}/admin/aliados`).flush([
      { id: 2, nombre: 'Banco Sur', tipo: 'banco', siglas: 'BS', url_logo: '/assets/img/aliados/sur.svg', activo: true },
      { id: 5, nombre: 'Banco Viejo', tipo: 'banco', activo: false },
    ]);
    const fixture = TestBed.createComponent(EditorAliadosComponent);
    fixture.detectChanges();
    return { fixture, http, editor: fixture.componentInstance, dom: fixture.nativeElement as HTMLElement };
  }

  it('lista activos y retirados, con el logo como imagen con alt', () => {
    const { http, dom } = crear();
    const img = dom.querySelector<HTMLImageElement>('img.logo-vista');
    expect(img?.getAttribute('alt')).toBe('Logo de Banco Sur');
    expect(img?.getAttribute('src')).toBe('assets/img/aliados/sur.svg');
    expect(dom.querySelector('[aria-label="Retirar Banco Sur"]')).toBeTruthy();
    expect(dom.querySelector('[aria-label="Reactivar Banco Viejo"]')).toBeTruthy();
    http.verify();
  });

  it('reactivar manda el aliado completo con activo y recarga', () => {
    const { http, editor } = crear();
    editor.reactivar(editor.aliados()[1]);
    const peticion = http.expectOne(`${API_URL}/admin/aliados/5`);
    expect(peticion.request.method).toBe('PUT');
    expect(peticion.request.body).toMatchObject({ nombre: 'Banco Viejo', tipo: 'banco', activo: true });
    peticion.flush({ mensaje: 'ok', id: 5 });
    http.expectOne(`${API_URL}/admin/aliados`).flush([]);
    http.expectOne(`${API_URL}/ofertas`).flush([]);
    http.verify();
  });

  it('muestra los asesores del aliado elegido y permite retirarlos', () => {
    const { fixture, http, editor, dom } = crear();
    editor.verAsesores(editor.aliados()[0]);
    http.expectOne(`${API_URL}/admin/aliados/2/asesores`).flush([
      { id: 7, nombre: 'Luisa', apellido: 'Gómez', email: 'luisa@sur.co', telefono: '', especialidad: '', activo: true },
    ]);
    fixture.detectChanges();
    expect(dom.querySelector('#titulo-asesores')?.textContent).toContain('Banco Sur');

    dom.querySelector<HTMLButtonElement>('[aria-label="Retirar a Luisa Gómez"]')!.click();
    http.expectOne(`${API_URL}/admin/aliados/2/asesores/7`).flush({ mensaje: 'ok', id: 7 });
    http.expectOne(`${API_URL}/admin/aliados/2/asesores`).flush([]);
    fixture.detectChanges();
    expect(dom.textContent).toContain('Este aliado aún no tiene asesores.');
    http.verify();
  });
});
