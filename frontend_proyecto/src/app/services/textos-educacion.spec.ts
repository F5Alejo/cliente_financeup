import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_URL } from './api';
import { TEXTOS_POR_DEFECTO, TextosEducacionService, reemplazar } from './textos-educacion';

describe('TextosEducacionService', () => {
  let servicio: TextosEducacionService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    servicio = TestBed.inject(TextosEducacionService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('reemplaza los marcadores conocidos y deja los demás', () => {
    expect(reemplazar('Terminaste {curso}, {estudiante}.', { curso: 'Ahorro' })).toBe('Terminaste Ahorro, {estudiante}.');
  });

  it('usa el respaldo mientras llegan los textos y luego los del MID', () => {
    servicio.cargar();
    servicio.cargar();
    expect(servicio.texto('educacion.banda.titulo')).toBe(TEXTOS_POR_DEFECTO['educacion.banda.titulo']);

    http.expectOne(`${API_URL}/textos/educacion`).flush({
      'educacion.banda.titulo': 'Aprende a manejar',
      'educacion.banda.palabras': ' tu plata.\n\n tus metas. ',
      'educacion.banda.texto': '   ',
    });

    expect(servicio.texto('educacion.banda.titulo')).toBe('Aprende a manejar');
    expect(servicio.lineas('educacion.banda.palabras')).toEqual(['tu plata.', 'tus metas.']);
    expect(servicio.texto('educacion.banda.texto')).toBe(TEXTOS_POR_DEFECTO['educacion.banda.texto']);
  });

  it('si el MID falla sigue con el respaldo y deja volver a pedir', () => {
    servicio.cargar();
    http.expectOne(`${API_URL}/textos/educacion`).flush({ error: 'caído' }, { status: 502, statusText: 'Bad Gateway' });
    expect(servicio.lineas('educacion.banda.palabras')).toEqual(['ahorrar.', 'invertir.', 'presupuestar.']);

    servicio.cargar();
    http.expectOne(`${API_URL}/textos/educacion`).flush({});
  });

  it('actualizar cambia el texto sin volver a pedirlo', () => {
    servicio.actualizar('certificado.banda.texto', 'Felicitaciones por {curso}.');
    expect(servicio.texto('certificado.banda.texto', { curso: 'Crédito' })).toBe('Felicitaciones por Crédito.');
  });
});
