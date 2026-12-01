import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { AlianzasService } from '../../../services/alianzas';
import { API_URL } from '../../../services/api';
import { EditorTextosAlianzasComponent } from './editor-textos-alianzas';

describe('EditorTextosAlianzasComponent', () => {
  it('guarda cada texto por separado y lo deja aplicado en la página', () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const fixture = TestBed.createComponent(EditorTextosAlianzasComponent);
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    http.expectOne(`${API_URL}/admin/textos/alianzas`).flush([
      { clave: 'banda_titulo', valor: 'Antes de solicitar,', descripcion: 'Título de la banda', fecha_modificacion: '' },
      { clave: 'banda_acento', valor: 'compara.', descripcion: 'Acento', fecha_modificacion: '' },
    ]);
    fixture.detectChanges();

    const dom: HTMLElement = fixture.nativeElement;
    const area = dom.querySelector<HTMLTextAreaElement>('#texto-alianzas-banda-titulo')!;
    expect(dom.querySelector('label[for="texto-alianzas-banda-titulo"]')).toBeTruthy();

    const editor = fixture.componentInstance;
    const fila = editor.filas()[0];
    fila.borrador = 'Compara primero';
    expect(editor.cambio(fila)).toBe(true);
    editor.guardar(fila);

    const peticion = http.expectOne(`${API_URL}/admin/textos/alianzas/banda_titulo`);
    expect(peticion.request.body).toEqual({ valor: 'Compara primero' });
    peticion.flush({ mensaje: 'ok' });

    expect(editor.filas()[0].valor).toBe('Compara primero');
    expect(TestBed.inject(AlianzasService).texto('banda_titulo')).toBe('Compara primero');
    expect(area).toBeTruthy();
    http.verify();
  });

  it('no deja guardar un texto vacío', () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const fixture = TestBed.createComponent(EditorTextosAlianzasComponent);
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    http.expectOne(`${API_URL}/admin/textos/alianzas`).flush([{ clave: 'sigue_1', valor: 'Hola', descripcion: '' }]);

    const editor = fixture.componentInstance;
    editor.guardar({ ...editor.filas()[0], borrador: '   ' });
    expect(editor.filas()[0].error).toBe('El texto no puede quedar vacío.');
    http.verify();
  });
});
