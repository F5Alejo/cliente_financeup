import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { API_URL } from '../../../services/api';
import { AlianzasComponent } from './alianzas';

describe('AlianzasComponent', () => {
  afterEach(() => sessionStorage.removeItem('financeup_user'));

  it('muestra el esqueleto hasta que termina la petición y ofrece reintentar si falla', async () => {
    sessionStorage.setItem('financeup_user', JSON.stringify({ id: 1, rol: 'user' }));

    TestBed.configureTestingModule({
      imports: [AlianzasComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    const fixture = TestBed.createComponent(AlianzasComponent);
    const http = TestBed.inject(HttpTestingController);
    await fixture.whenStable();

    const raiz: HTMLElement = fixture.nativeElement;
    expect(raiz.querySelector('[aria-busy="true"] app-esqueleto')).not.toBeNull();
    expect(raiz.querySelector('.mis-solicitudes tbody[aria-busy="true"] app-esqueleto')).not.toBeNull();
    http.expectOne(`${API_URL}/solicitud-credito/usuario/1`).flush([]);
    http.expectOne(`${API_URL}/ofertas`).flush(
      { error: 'Servicio temporalmente no disponible.' },
      { status: 502, statusText: 'Bad Gateway' },
    );
    await fixture.whenStable();

    expect(raiz.querySelector('[aria-busy="true"]')).toBeNull();
    expect(raiz.textContent).toContain('No pudimos cargar los productos');
    const estadoSolicitudes = raiz.querySelector('.mis-solicitudes app-estado-vacio');
    expect(estadoSolicitudes?.textContent).toContain('Aún no has radicado solicitudes');
    estadoSolicitudes?.querySelector('button')?.click();
    expect(document.activeElement?.id).toBe('buscar-productos');
    http.expectOne(`${API_URL}/textos/alianzas`).flush({});
    http.verify();
  });

  it.each([
    { tasas: [15, 8, 12], ganadora: 'Producto 2' },
    { tasas: [8, 8, 12], ganadora: null },
    { tasas: [15, null, 8], ganadora: null },
    { tasas: [15, 0, 8], ganadora: 'Producto 2' },
    { tasas: [15, 9, 3], ganadora: 'Producto 2', ahorroUltimo: true },
  ])('marca la tasa ganadora para $tasas solo si los datos permiten compararla', async ({ tasas, ganadora, ahorroUltimo }) => {
    TestBed.configureTestingModule({
      imports: [AlianzasComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(AlianzasComponent);
    const http = TestBed.inject(HttpTestingController);
    http.expectOne(`${API_URL}/ofertas`).flush(tasas.map((tasa, i) => ({
      id: i + 1,
      slug: ['fintech-luz', 'banco-andino', 'microcredito-ya'][i],
      aliado: 'Aliado',
      categoria: 'Crédito',
      promesa: `Producto ${i + 1}`,
      descripcion: 'Consulta las condiciones.',
      familia: ahorroUltimo && i === tasas.length - 1 ? 'ahorro' : i === 0 ? 'tarjetas' : 'creditos',
      tasa_desde: tasa,
      monto_maximo: 1000000,
      plazo_maximo: 12,
    })));
    await fixture.whenStable();

    const raiz: HTMLElement = fixture.nativeElement;
    const fotos = raiz.querySelectorAll<HTMLImageElement>('.producto img');
    expect(fotos).toHaveLength(3);
    expect(fotos[0].getAttribute('fetchpriority')).toBe('high');
    expect(fotos[1].getAttribute('loading')).toBe('lazy');
    expect(fotos[2].getAttribute('loading')).toBe('lazy');
    const marcas = raiz.querySelectorAll('.producto .mejor');
    expect(marcas).toHaveLength(ganadora ? 1 : 0);
    if (ganadora) {
      expect(marcas[0].textContent).toContain('Menor tasa');
      expect(marcas[0].closest('article')?.querySelector('h2')?.textContent).toBe(ganadora);
    }
    expect(raiz.querySelectorAll('.ficha__tasa')).toHaveLength(tasas.length);
    http.expectOne(`${API_URL}/textos/alianzas`).flush({});
    http.verify();
  });
  it('pone primero las destacadas y luego por compatibilidad, con perfiles, etiquetas y textos de la base', async () => {
    TestBed.configureTestingModule({
      imports: [AlianzasComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(AlianzasComponent);
    const http = TestBed.inject(HttpTestingController);
    const base = { aliado: 'Aliado', categoria: 'Crédito', descripcion: '', familia: 'creditos', tasa_desde: 10, monto_maximo: 1000000, plazo_maximo: 12 };
    http.expectOne(`${API_URL}/ofertas`).flush([
      { ...base, id: 1, slug: 'a', promesa: 'Baja compatibilidad', compatibilidad: 40, perfiles: ['Independiente'] },
      { ...base, id: 2, slug: 'b', promesa: 'Alta compatibilidad', compatibilidad: 90, perfiles: ['Asalariado', 'Independiente'] },
      { ...base, id: 3, slug: 'c', promesa: 'Destacada', compatibilidad: 10, destacada: true, etiquetas: ['100% digital'], cta_secundaria: 'Ver tarifas' },
    ]);
    http.expectOne(`${API_URL}/textos/alianzas`).flush({ banda_acento: 'elige bien.' });
    await fixture.whenStable();

    const raiz: HTMLElement = fixture.nativeElement;
    const promesas = [...raiz.querySelectorAll('.producto__promesa')].map((h) => h.textContent?.trim());
    expect(promesas).toEqual(['Destacada', 'Alta compatibilidad', 'Baja compatibilidad']);

    const perfiles = [...raiz.querySelectorAll('[aria-label="Tu perfil"] button')].map((b) => b.textContent?.trim());
    expect(perfiles).toEqual(['Asalariado', 'Independiente']);

    const destacada = raiz.querySelectorAll('article')[0];
    expect(destacada.querySelector('.etiquetas')?.textContent).toContain('100% digital');
    expect(destacada.querySelector('.btn--enlace')?.textContent).toContain('Ver tarifas');
    expect(raiz.querySelectorAll('article')[1].querySelector('.btn--enlace')?.textContent).toContain('Conocer el producto');
    expect(raiz.textContent).toContain('elige bien.');
    http.verify();
  });
});
