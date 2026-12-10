import { By } from '@angular/platform-browser';
import { EditorTemarioComponent } from './editor-temario';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { API_URL } from '../../../services/api';
import { AuthService } from '../../../services/auth';
import { AdminEducacionComponent } from './educacion';

/** Atiende lo que piden las tarjetas de escuelas, instructores y textos de la página. */
function atenderEditores(http: HttpTestingController) {
  const rutas = [`${API_URL}/admin/escuelas`, `${API_URL}/admin/instructores`, `${API_URL}/admin/textos/educacion`];
  http.match((r) => r.method === 'GET' && rutas.includes(r.url) && (r.url !== rutas[1] || r.params.has('todos')))
    .forEach((p) => p.flush([]));
}

describe('AdminEducacionComponent', () => {
  it('combina escuela y nivel y restaura ambas selecciones al limpiar', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AuthService, useValue: { obtenerUsuario: () => null } },
      ],
    });
    const fixture = TestBed.createComponent(AdminEducacionComponent);
    const http = TestBed.inject(HttpTestingController);
    const componente = fixture.componentInstance;
    const dom: HTMLElement = fixture.nativeElement;
    http.expectOne(`${API_URL}/cursos`).flush([
      { id: 1, nombre: 'Ahorro', cursos: [{ id: 1, titulo: 'Presupuesto', nivel: 'basico', imagen: '' }] },
      { id: 2, nombre: 'Crédito', cursos: [{ id: 2, titulo: 'Intereses', nivel: 'avanzado', imagen: '' }] },
    ]);
    componente.filtroEscuela.set(1);
    componente.filtroNivel.set('Avanzado');
    fixture.detectChanges();
    await fixture.whenStable();
    expect(dom.textContent).toContain('Ningún resultado para los filtros aplicados.');

    dom.querySelector<HTMLButtonElement>('app-estado-vacio button')!.click();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(componente.filtroEscuela()).toBe(0);
    expect(componente.filtroNivel()).toBe('');
    expect(dom.querySelectorAll('app-tabla-admin tbody tr')).toHaveLength(2);
    atenderEditores(http);
    http.match(`${API_URL}/admin/cursos/retirados`).forEach((p) => p.flush([]));
    http.verify();
  });

  it('abre el temario del curso recién creado y vincula la primera lectura', async () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]),
        { provide: AuthService, useValue: { obtenerUsuario: () => null } }],
    });
    const fixture = TestBed.createComponent(AdminEducacionComponent);
    const panel = fixture.componentInstance;
    const http = TestBed.inject(HttpTestingController);
    http.expectOne(`${API_URL}/cursos`).flush([{ id: 1, nombre: 'Ahorro', cursos: [] }]);
    panel.abrirFormulario();
    http.expectOne(`${API_URL}/admin/instructores`).flush([{ Id: 4, Nombre: 'Laura' }]);
    panel.formulario.patchValue({ titulo: 'Mi presupuesto', contenido: 'Gastos fijos', idInstructor: 4, certificado: true });
    panel.guardar();
    const alta = http.expectOne(`${API_URL}/admin/cursos`);
    expect(alta.request.body.id_instructor).toBe(4);
    alta.flush({ id: 9 });
    http.expectOne(`${API_URL}/cursos`).flush([]);
    fixture.detectChanges();
    http.expectOne(`${API_URL}/admin/cursos/9/lecciones`).flush([]);
    http.expectOne(`${API_URL}/admin/cursos/9/detalles`).flush([]);
    const editor = fixture.debugElement.query(By.directive(EditorTemarioComponent)).componentInstance as EditorTemarioComponent;
    editor.editarLeccion();
    const lectura = { ...editor.leccion()!, titulo: 'Gastos', cuerpo: 'Anota tus gastos.' };
    editor.guardarLeccion(lectura);
    const clase = http.expectOne(`${API_URL}/admin/cursos/9/lecciones`);
    expect(clase.request.method).toBe('POST');
    expect(clase.request.body.cuerpo).toBe(lectura.cuerpo);
    clase.flush({ id: 11 });
    http.expectOne(`${API_URL}/cursos`).flush([]);
    http.expectOne(`${API_URL}/admin/cursos/9/lecciones`).flush([{ ...lectura, id: 11 }]);
    http.expectOne(`${API_URL}/admin/cursos/9/detalles`).flush([]);
    expect(editor.lecciones()[0].id).toBe(11);
    atenderEditores(http);
    http.match(`${API_URL}/admin/cursos/retirados`).forEach((p) => p.flush([]));
    http.verify();
  });
});
