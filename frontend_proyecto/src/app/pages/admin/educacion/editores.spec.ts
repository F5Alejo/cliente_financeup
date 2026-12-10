import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_URL } from '../../../services/api';
import { TextosEducacionService } from '../../../services/textos-educacion';
import { EditorEscuelasComponent } from './editor-escuelas';
import { EditorInstructoresComponent } from './editor-instructores';
import { EditorQuizComponent } from './editor-quiz';
import { EditorTextosComponent } from './editor-textos';

function preparar() {
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
  return TestBed.inject(HttpTestingController);
}

/** Atiende la recarga del catálogo público que hacen las escuelas al guardarse. */
function cerrar(http: HttpTestingController) {
  http.match(`${API_URL}/cursos`).forEach((p) => p.flush([]));
  http.verify();
}

const ESCUELA = { id: 1, nombre: 'Ahorro', descripcion: '', slug: 'ahorro', orden: 1, activo: true, cursos_activos: 2 };

describe('EditorEscuelasComponent', () => {
  it('muestra en una alerta por qué no se puede retirar la escuela', async () => {
    const http = preparar();
    const fixture = TestBed.createComponent(EditorEscuelasComponent);
    await fixture.whenStable();
    http.expectOne(`${API_URL}/admin/escuelas`).flush([ESCUELA, { ...ESCUELA, id: 2, nombre: 'Crédito', activo: false }]);
    await fixture.whenStable();
    const dom: HTMLElement = fixture.nativeElement;
    expect(dom.querySelectorAll('tbody tr')).toHaveLength(2);

    dom.querySelector<HTMLButtonElement>('[aria-label="Retirar Ahorro"]')!.click();
    http.expectOne({ method: 'DELETE', url: `${API_URL}/admin/escuelas/1` }).flush(
      { error: 'No se puede retirar la escuela: tiene 2 curso(s) activo(s).' },
      { status: 409, statusText: 'Conflict' },
    );
    await fixture.whenStable();
    expect(dom.querySelector('[role="alert"]')?.textContent).toContain('tiene 2 curso(s) activo(s)');
    cerrar(http);
  });

  it('reactiva con PUT enviando la escuela completa con activo=true', async () => {
    const http = preparar();
    const fixture = TestBed.createComponent(EditorEscuelasComponent);
    await fixture.whenStable();
    http.expectOne(`${API_URL}/admin/escuelas`).flush([]);
    const editor = fixture.componentInstance;
    editor.reactivar({ ...ESCUELA, activo: false });
    const cambio = http.expectOne({ method: 'PUT', url: `${API_URL}/admin/escuelas/1` });
    expect(cambio.request.body).toMatchObject({ nombre: 'Ahorro', slug: 'ahorro', activo: true });
    cambio.flush({ id: 1 });
    http.expectOne(`${API_URL}/admin/escuelas`).flush([ESCUELA]);
    expect(editor.escuelas()).toHaveLength(1);
    cerrar(http);
  });

  it('una escuela nueva queda de última en el orden', async () => {
    const http = preparar();
    const fixture = TestBed.createComponent(EditorEscuelasComponent);
    await fixture.whenStable();
    http.expectOne(`${API_URL}/admin/escuelas`).flush([ESCUELA, { ...ESCUELA, id: 2, orden: 4 }]);
    fixture.componentInstance.editar();
    expect(fixture.componentInstance.escuela()).toMatchObject({ id: 0, orden: 5, activo: true });
    cerrar(http);
  });
});

describe('EditorInstructoresComponent', () => {
  it('crea el instructor con las iniciales en mayúscula y recarga la lista', async () => {
    const http = preparar();
    const fixture = TestBed.createComponent(EditorInstructoresComponent);
    await fixture.whenStable();
    http.expectOne((r) => r.url === `${API_URL}/admin/instructores` && r.params.get('todos') === 'true').flush([]);
    const editor = fixture.componentInstance;
    editor.editar();
    editor.guardar({ ...editor.instructor()!, nombre: 'Laura Gómez', iniciales: ' lg ' });
    const alta = http.expectOne({ method: 'POST', url: `${API_URL}/admin/instructores` });
    expect(alta.request.body).toMatchObject({ nombre: 'Laura Gómez', iniciales: 'LG', activo: true });
    alta.flush({ id: 7 });
    http.expectOne((r) => r.url === `${API_URL}/admin/instructores`).flush([
      { id: 7, nombre: 'Laura Gómez', cargo: '', iniciales: 'LG', activo: true },
    ]);
    expect(editor.instructor()).toBeNull();
    await fixture.whenStable();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Laura Gómez');
    cerrar(http);
  });
});

describe('EditorTextosComponent', () => {
  it('guarda una fila y la página pública ve el cambio', async () => {
    const http = preparar();
    const fixture = TestBed.createComponent(EditorTextosComponent);
    await fixture.whenStable();
    http.expectOne(`${API_URL}/admin/textos/educacion`).flush([
      { clave: 'educacion.banda.titulo', valor: 'Aprende a', descripcion: 'Título', fecha_modificacion: '' },
      { clave: 'educacion.banda.texto', valor: 'Cursos cortos', descripcion: 'Texto', fecha_modificacion: '' },
    ]);
    await fixture.whenStable();
    const dom: HTMLElement = fixture.nativeElement;
    expect(dom.querySelector('label[for="texto-educacion-banda-titulo"]')?.textContent).toContain('educacion.banda.titulo');

    const editor = fixture.componentInstance;
    const fila = editor.filas()[0];
    editor.guardar({ ...fila, borrador: '  ' });
    expect(editor.filas()[0].error).toBe('El texto no puede quedar vacío.');

    editor.guardar({ ...fila, borrador: ' Aprende a cuidar ' });
    const guardado = http.expectOne({ method: 'PUT', url: `${API_URL}/admin/textos/educacion/educacion.banda.titulo` });
    expect(guardado.request.body).toEqual({ valor: 'Aprende a cuidar' });
    guardado.flush({});
    expect(editor.filas()[0]).toMatchObject({ valor: 'Aprende a cuidar', guardando: false, error: '' });
    expect(editor.filas()[1].valor).toBe('Cursos cortos');
    expect(TestBed.inject(TextosEducacionService).texto('educacion.banda.titulo')).toBe('Aprende a cuidar');
    cerrar(http);
  });
});

describe('EditorQuizComponent', () => {
  async function abrir(http: HttpTestingController) {
    const fixture = TestBed.createComponent(EditorQuizComponent);
    fixture.componentRef.setInput('leccion', 8);
    await fixture.whenStable();
    http.expectOne(`${API_URL}/admin/lecciones/8/preguntas`).flush([]);
    return fixture.componentInstance;
  }

  it('exige al menos 2 opciones y exactamente una correcta', async () => {
    const http = preparar();
    const editor = await abrir(http);
    editor.editar();
    const d = editor.pregunta()!;
    expect(d.opciones).toHaveLength(3);
    d.opciones.forEach((o, i) => (o.texto = `Opción ${i + 1}`));
    expect(editor.problema(d)).toBe('');

    editor.marcarCorrecta(d, d.opciones[2]);
    expect(d.opciones.map((o) => o.es_correcta)).toEqual([false, false, true]);

    // Las opciones nuevas se quitan del formulario
    editor.quitarOpcion(d, d.opciones[2]);
    editor.quitarOpcion(d, d.opciones[1]);
    expect(d.opciones).toHaveLength(1);
    expect(editor.problema(d)).toBe('La pregunta necesita al menos 2 opciones.');

    editor.agregarOpcion(d);
    d.opciones[1].texto = 'Otra';
    expect(editor.problema(d)).toBe('Marca exactamente una opción correcta.');
    editor.guardar(d);
    expect(editor.error()).toBe('Marca exactamente una opción correcta.');
    http.verify();
  });

  it('retira una opción guardada en lugar de quitarla y guarda la pregunta con PUT', async () => {
    const http = preparar();
    const editor = await abrir(http);
    editor.editar({
      id: 4, enunciado: '¿Qué es ahorrar?', explicacion: '', orden: 1, activo: true,
      opciones: [
        { id: 10, texto: 'Guardar', es_correcta: true, orden: 1, activo: true },
        { id: 11, texto: 'Gastar', es_correcta: false, orden: 2, activo: true },
        { id: 12, texto: 'Prestar', es_correcta: false, orden: 3, activo: true },
      ],
    });
    const d = editor.pregunta()!;
    editor.quitarOpcion(d, d.opciones[2]);
    expect(d.opciones[2].activo).toBe(false);

    editor.guardar(d);
    const cambio = http.expectOne({ method: 'PUT', url: `${API_URL}/admin/preguntas/4` });
    expect(cambio.request.body.opciones).toHaveLength(3);
    expect(cambio.request.body.opciones[2]).toMatchObject({ id: 12, activo: false });
    cambio.flush({ id: 4 });
    http.expectOne(`${API_URL}/admin/lecciones/8/preguntas`).flush([]);
    expect(editor.pregunta()).toBeNull();
    http.verify();
  });
});
