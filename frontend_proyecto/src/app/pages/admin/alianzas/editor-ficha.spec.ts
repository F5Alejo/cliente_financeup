import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { API_URL } from '../../../services/api';
import { EditorFichaComponent } from './editor-ficha';

describe('EditorFichaComponent', () => {
  function crear() {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const fixture = TestBed.createComponent(EditorFichaComponent);
    fixture.componentRef.setInput('oferta', 4);
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne(`${API_URL}/admin/ofertas/4/detalles`).flush([{ id: 1, tipo: 'perfil', texto: 'Asalariado', orden: 1 }]);
    http.expectOne(`${API_URL}/admin/ofertas/4/tarifas`).flush([{ id: 2, concepto: 'Cuota de manejo', valor: '$0', orden: 1 }]);
    http.expectOne(`${API_URL}/admin/ofertas/4/preguntas`).flush(null);
    fixture.detectChanges();
    return { fixture, http, editor: fixture.componentInstance, dom: fixture.nativeElement as HTMLElement };
  }

  it('lista cada parte de la ficha con botones por fila', () => {
    const { http, dom } = crear();
    expect(dom.querySelectorAll('fieldset legend')).toHaveLength(3);
    expect(dom.textContent).toContain('Perfil:');
    expect(dom.querySelector('[aria-label="Editar Cuota de manejo"]')).toBeTruthy();
    expect(dom.querySelector('[aria-label="Preguntas frecuentes de la oferta"]')?.textContent).toContain('Aún no hay filas');
    http.verify();
  });

  it('una fila nueva va al final, se guarda y recarga la ficha y la vitrina', () => {
    const { fixture, http, editor, dom } = crear();
    editor.editar('detalles');
    const edicion = editor.edicion()!;
    expect(edicion.fila.orden).toBe(2);
    edicion.fila.texto = 'Sin codeudor';
    edicion.fila.tipo = 'requisito';
    fixture.detectChanges();
    expect(dom.querySelector('label[for="fila-detalles-tipo"]')).toBeTruthy();

    editor.guardarFila(edicion);
    const peticion = http.expectOne(`${API_URL}/admin/ofertas/4/detalles`);
    expect(peticion.request.method).toBe('POST');
    expect(peticion.request.body).toEqual({ tipo: 'requisito', texto: 'Sin codeudor', orden: 2 });
    peticion.flush({ mensaje: 'ok', id: 9 });

    http.expectOne(`${API_URL}/ofertas`).flush([]);
    http.expectOne(`${API_URL}/admin/ofertas/4/detalles`).flush([]);
    http.expectOne(`${API_URL}/admin/ofertas/4/tarifas`).flush([]);
    http.expectOne(`${API_URL}/admin/ofertas/4/preguntas`).flush([]);
    expect(editor.edicion()).toBeNull();
    http.verify();
  });

  it('al bajar una fila renumera y guarda solo las dos filas que cambian de lugar', () => {
    const { http, editor } = crear();
    editor.detalles.set([
      { id: 1, tipo: 'perfil', texto: 'A', orden: 1 },
      { id: 2, tipo: 'perfil', texto: 'B', orden: 2 },
      { id: 3, tipo: 'perfil', texto: 'C', orden: 3 },
    ]);
    editor.mover('detalles', 0, 1);
    const b = http.expectOne(`${API_URL}/admin/ofertas/4/detalles/2`);
    const a = http.expectOne(`${API_URL}/admin/ofertas/4/detalles/1`);
    expect(b.request.method).toBe('PUT');
    expect(b.request.body.orden).toBe(1);
    expect(a.request.body.orden).toBe(2);
    b.flush({});
    a.flush({});
    http.match(() => true).forEach((p) => p.flush([]));
  });

  it('no mueve la primera fila hacia arriba', () => {
    const { http, editor } = crear();
    editor.mover('detalles', 0, -1);
    http.verify();
  });

  it('si el MID rechaza la fila muestra el error', () => {
    const { fixture, http, editor, dom } = crear();
    editor.retirar('tarifas', editor.tarifas()[0]);
    http
      .expectOne(`${API_URL}/admin/ofertas/4/tarifas/2`)
      .flush({ error: 'La tarifa no existe' }, { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();
    expect(dom.querySelector('[role="alert"]')?.textContent).toContain('La tarifa no existe');
    http.verify();
  });
});
