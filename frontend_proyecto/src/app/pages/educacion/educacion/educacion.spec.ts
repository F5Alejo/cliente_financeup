import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { API_URL } from '../../../services/api';
import { EducacionComponent } from './educacion';

describe('EducacionComponent', () => {
  afterEach(() => sessionStorage.removeItem('financeup_user'));
  it('muestra el esqueleto hasta que termina la petición y ofrece reintentar si falla', async () => {
    TestBed.configureTestingModule({
      imports: [EducacionComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    const fixture = TestBed.createComponent(EducacionComponent);
    const http = TestBed.inject(HttpTestingController);
    await fixture.whenStable();

    const raiz: HTMLElement = fixture.nativeElement;
    expect(raiz.querySelector('[aria-busy="true"] app-esqueleto')).not.toBeNull();
    http.expectOne(`${API_URL}/cursos`).flush(
      { error: 'Servicio temporalmente no disponible.' },
      { status: 502, statusText: 'Bad Gateway' },
    );
    await fixture.whenStable();

    expect(raiz.querySelector('[aria-busy="true"]')).toBeNull();
    expect(raiz.textContent).toContain('No pudimos cargar los cursos');
    // La página también pide los textos editables del encabezado
    http.match(`${API_URL}/textos/educacion`).forEach((p) => p.flush({}));
    http.verify();
  });

  it('enlaza la primera clase pendiente de un curso empezado', async () => {
    sessionStorage.setItem('financeup_user', JSON.stringify({ id: 1, rol: 'user' }));
    TestBed.configureTestingModule({
      imports: [EducacionComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(EducacionComponent);
    const http = TestBed.inject(HttpTestingController);
    await fixture.whenStable();

    const curso = {
      id: 7, titulo: 'Mi presupuesto', imagen: '/assets/img/educacion/presupuesto.webp', descripcion: '', nivel: 'basico', formato: 'video',
      instructor: { nombre: 'Instructora' },
    };
    http.expectOne(`${API_URL}/cursos`).flush([
      { id: 3, nombre: 'Finanzas', slug: 'finanzas', cursos: [curso] },
    ]);
    http.expectOne(`${API_URL}/progreso-educativo/1`).flush({
      modulos: [{ id_modulo: 7, porcentaje: 50 }],
    });
    await fixture.whenStable();
    http.expectOne(`${API_URL}/cursos/7?usuario=1`).flush({
      ...curso,
      lecciones: [
        { id: 11, titulo: 'Ingresos', completada: true, duracion_min: 3 },
        { id: 12, titulo: 'Gastos fijos', completada: false, duracion_min: 4 },
      ],
    });
    await fixture.whenStable();

    const raiz: HTMLElement = fixture.nativeElement;
    const tarjeta = raiz.querySelector('.seguir');
    expect(tarjeta?.textContent).toContain('Continúa donde quedaste');
    expect(tarjeta?.textContent).toContain('Gastos fijos');
    expect(tarjeta?.querySelector('a')?.getAttribute('href')).toBe('/educacion/curso/7/clase/12');
    expect(tarjeta?.querySelector('[role="meter"]')?.getAttribute('aria-valuenow')).toBe('50');
    expect(tarjeta?.querySelector('img')?.getAttribute('fetchpriority')).toBe('high');
    expect(raiz.querySelector('.pista img')?.getAttribute('loading')).toBe('lazy');
    expect(raiz.querySelector('.mis-cursos a')?.getAttribute('href')).toBe('/educacion/curso/7');
    expect(raiz.querySelector('[role="group"][aria-label="Escuela"] button')?.getAttribute('aria-pressed')).toBe('false');
    // La página también pide los textos editables del encabezado
    http.match(`${API_URL}/textos/educacion`).forEach((p) => p.flush({}));
    http.verify();
  });

  it('Mis cursos muestra solo los empezados: en curso primero y al final los terminados', async () => {
    sessionStorage.setItem('financeup_user', JSON.stringify({ id: 1, rol: 'user' }));
    TestBed.configureTestingModule({
      imports: [EducacionComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(EducacionComponent);
    const http = TestBed.inject(HttpTestingController);
    await fixture.whenStable();

    const curso = (id: number, titulo: string) => ({
      id, titulo, imagen: '', descripcion: '', nivel: 'basico', formato: 'video', instructor: { nombre: 'Instructora' },
    });
    http.expectOne(`${API_URL}/cursos`).flush([
      { id: 3, nombre: 'Finanzas', slug: 'finanzas', cursos: [curso(1, 'Terminado'), curso(2, 'Pendiente'), curso(3, 'Poco'), curso(4, 'Mucho')] },
    ]);
    http.expectOne(`${API_URL}/progreso-educativo/1`).flush({
      modulos: [
        { id_modulo: 1, porcentaje: 100 },
        { id_modulo: 2, porcentaje: 0 },
        { id_modulo: 3, porcentaje: 20 },
        { id_modulo: 4, porcentaje: 80 },
      ],
    });
    await fixture.whenStable();
    for (const pendiente of http.match(() => true)) pendiente.flush({ lecciones: [] });
    await fixture.whenStable();

    const raiz: HTMLElement = fixture.nativeElement;
    const titulos = [...raiz.querySelectorAll('.mi-curso__enlace')].map((a) => a.textContent?.trim());
    expect(titulos).toEqual(['Mucho', 'Poco', 'Terminado']);
    expect(raiz.querySelector('.mis-cursos__resumen')?.textContent?.replace(/\s+/g, ' ').trim()).toBe(
      '2 en curso,1 terminado',
    );
    expect(raiz.querySelector('.mis-cursos__mas')).toBeNull();
  });

  it('espera el avance antes de mostrar el estado vacío de Mis cursos', async () => {
    sessionStorage.setItem('financeup_user', JSON.stringify({ id: 1, rol: 'user' }));
    TestBed.configureTestingModule({
      imports: [EducacionComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(EducacionComponent);
    const http = TestBed.inject(HttpTestingController);
    const raiz: HTMLElement = fixture.nativeElement;
    await fixture.whenStable();
    http.expectOne(`${API_URL}/cursos`).flush([]);
    await fixture.whenStable();
    expect(raiz.querySelector('.mis-cursos[aria-busy="true"] app-esqueleto')).not.toBeNull();
    expect(raiz.querySelector('.mis-cursos app-estado-vacio')).toBeNull();

    http.expectOne(`${API_URL}/progreso-educativo/1`).flush({ modulos: [] });
    await fixture.whenStable();
    const estado = raiz.querySelector('.mis-cursos app-estado-vacio');
    expect(estado?.textContent).toContain('Aún no tienes cursos empezados.');
    estado?.querySelector('button')?.click();
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Filtrar cursos');
    // La página también pide los textos editables del encabezado
    http.match(`${API_URL}/textos/educacion`).forEach((p) => p.flush({}));
    http.verify();
  });
});
