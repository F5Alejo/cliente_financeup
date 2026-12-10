import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_URL } from './api';
import { EducacionService, PreguntaAdmin } from './educacion';

/** Escuelas, instructores, cuestionarios y textos del panel de Educación. */
describe('EducacionService: maestros, cuestionario y textos', () => {
  let servicio: EducacionService;
  let http: HttpTestingController;

  beforeEach(() => {
    // Sin sesión: así el servicio no pide el avance del usuario al arrancar
    sessionStorage.clear();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    servicio = TestBed.inject(EducacionService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    // Guardar o retirar escuelas recarga el catálogo público
    http.match(`${API_URL}/cursos`).forEach((p) => p.flush([]));
    http.verify();
  });

  it('crea con POST y edita con PUT una escuela', () => {
    const escuela = { id: 0, nombre: 'Ahorro', descripcion: '', slug: '', orden: 1, activo: true };
    servicio.guardarEscuela(escuela).subscribe();
    const alta = http.expectOne(`${API_URL}/admin/escuelas`);
    expect(alta.request.method).toBe('POST');
    alta.flush({ id: 3, slug: 'ahorro' });

    servicio.guardarEscuela({ ...escuela, id: 3, activo: false }).subscribe();
    const cambio = http.expectOne(`${API_URL}/admin/escuelas/3`);
    expect(cambio.request.method).toBe('PUT');
    expect(cambio.request.body.activo).toBe(false);
    cambio.flush({ id: 3 });
  });

  it('retira escuelas e instructores con DELETE y lista todos los instructores', () => {
    servicio.retirarEscuela(2).subscribe();
    http.expectOne({ method: 'DELETE', url: `${API_URL}/admin/escuelas/2` }).flush({});
    servicio.retirarInstructor(5).subscribe();
    http.expectOne({ method: 'DELETE', url: `${API_URL}/admin/instructores/5` }).flush({});

    servicio.instructoresAdmin().subscribe();
    const lista = http.expectOne((r) => r.url === `${API_URL}/admin/instructores`);
    expect(lista.request.params.get('todos')).toBe('true');
    lista.flush([]);
  });

  it('pide el cuestionario y envía solo las respuestas (el usuario sale de la sesión)', () => {
    servicio.obtenerQuiz(8).subscribe();
    http.expectOne(`${API_URL}/clase/8/quiz`).flush({ id_leccion: 8, porcentaje_aprobacion: 70, preguntas: [] });

    servicio.responderQuiz(8, [{ id_pregunta: 1, id_opcion: 2 }]).subscribe();
    const envio = http.expectOne(`${API_URL}/clase/8/quiz/responder`);
    expect(envio.request.method).toBe('POST');
    expect(envio.request.body).toEqual({ respuestas: [{ id_pregunta: 1, id_opcion: 2 }] });
    envio.flush({ aciertos: 1, total: 1, porcentaje: 100, aprobado: true });
  });

  it('guarda una pregunta nueva en su clase y edita una existente por id', () => {
    const pregunta: PreguntaAdmin = { id: 0, enunciado: '¿Qué es ahorrar?', explicacion: '', orden: 1, activo: true, opciones: [] };
    servicio.guardarPregunta(8, pregunta).subscribe();
    http.expectOne({ method: 'POST', url: `${API_URL}/admin/lecciones/8/preguntas` }).flush({ id: 4 });

    servicio.guardarPregunta(8, { ...pregunta, id: 4 }).subscribe();
    http.expectOne({ method: 'PUT', url: `${API_URL}/admin/preguntas/4` }).flush({ id: 4 });

    servicio.retirarPregunta(4).subscribe();
    http.expectOne({ method: 'DELETE', url: `${API_URL}/admin/preguntas/4` }).flush({});
  });

  it('guarda un texto por su clave enviando solo el valor', () => {
    servicio.guardarTexto('educacion.banda.titulo', 'Aprende a').subscribe();
    const guardado = http.expectOne(`${API_URL}/admin/textos/educacion/educacion.banda.titulo`);
    expect(guardado.request.method).toBe('PUT');
    expect(guardado.request.body).toEqual({ valor: 'Aprende a' });
    guardado.flush({});
  });
});
