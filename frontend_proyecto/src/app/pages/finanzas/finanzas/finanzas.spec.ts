import { FinanzasService } from '../../../services/finanzas';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { API_URL } from '../../../services/api';
import { MetasService } from '../../../services/metas';
import { InversionesService } from '../../../services/inversiones';

import { FinanzasComponent } from './finanzas';

describe('Finanzas', () => {
  let component: FinanzasComponent;
  let fixture: ComponentFixture<FinanzasComponent>;
  let http: HttpTestingController;
  const clavePasos = 'financeup.primeros-pasos.ocultos.1';

  beforeEach(async () => {
    sessionStorage.setItem('financeup_user', JSON.stringify({ id: 1, nombre: 'Ana', rol: 'user' }));
    await TestBed.configureTestingModule({
      imports: [FinanzasComponent],
      // Rutas vacías: RouterLink necesita el router y '**' absorbe navegaciones como /login.
      providers: [provideRouter([{ path: '**', children: [] }]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(FinanzasComponent);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    await fixture.whenStable();
    http.expectOne(`${API_URL}/movimientos/usuario/1`).flush([]);
    http.expectOne(`${API_URL}/metas/usuario/1`).flush({ metas: [] });
    http.expectOne(`${API_URL}/inversiones/usuario/1`).flush({ inversiones: [], grafica: [] });
    http.expectOne(`${API_URL}/cursos`).flush([]);
  });

  afterEach(() => {
    sessionStorage.removeItem('financeup_user');
    localStorage.removeItem(clavePasos);
  });

  it.each([
    { hechos: 0, estados: [false, false, false, false], actual: 'Registrar tu primer movimiento' },
    { hechos: 2, estados: [true, true, false, false], actual: 'Registrar una inversión' },
    { hechos: 4, estados: [true, true, true, true], actual: null },
  ])('calcula $hechos de 4 pasos con los datos guardados', async ({ hechos, estados, actual }) => {
    if (hechos >= 2) {
      TestBed.inject(FinanzasService).movimientos.set([
        { id: 1, concepto: 'Pago', tipo: 'ingreso', valor: 350_000, categoria: 'Salario', fecha: '2026-11-01' },
      ]);
      TestBed.inject(MetasService).metas.set([
        { id: 1, nombre: 'Estudios', icono: 'target', actual: 100_000, objetivo: 100_000, porcentaje: 100, cumplida: true },
      ]);
    }
    if (hechos === 4) {
      TestBed.inject(InversionesService).inversiones.set([
        { id: 1, nombre: 'CDT', monto: 100_000, rendimiento: 0, riesgo: 'Bajo', duracion: '6 meses' },
      ]);
    }
    http.expectOne(`${API_URL}/progreso-educativo/1`).flush({
      modulos: hechos === 4 ? [{ id_modulo: 7, porcentaje: 10 }] : [],
    });
    await fixture.whenStable();
    http.verify();

    const raiz: HTMLElement = fixture.nativeElement;
    expect(component.primerosPasos().map((paso) => paso.hecho)).toEqual(estados);
    expect(component.pasosHechos()).toBe(hechos);
    expect(raiz.querySelector('.primeros-pasos') !== null).toBe(hechos < 4);
    expect(raiz.querySelector('[aria-current="step"] .primeros-pasos__nombre')?.textContent ?? null).toBe(actual);
    expect(raiz.querySelector('.primeros-pasos__avance .cifra')?.textContent ?? null)
      .toBe(hechos < 4 ? `${hechos} de 4` : null);
  });

  // El MID manda TODOS los cursos, también los que el usuario no ha empezado (0 %)
  it('no marca "Empezar un curso" si todos los cursos están en 0 %', async () => {
    http.expectOne(`${API_URL}/progreso-educativo/1`).flush({
      modulos: [{ id_modulo: 7, porcentaje: 0 }, { id_modulo: 8, porcentaje: 0 }],
    });
    await fixture.whenStable();
    http.verify();

    expect(component.primerosPasos()[3].hecho).toBe(false);
  });

  it('espera el avance educativo y la consulta de finanzas antes de mostrar los pasos', async () => {
    const servicio = TestBed.inject(FinanzasService);
    const raiz: HTMLElement = fixture.nativeElement;
    expect(raiz.querySelector('.primeros-pasos')).toBeNull();
    servicio.cargando.set(true);
    http.expectOne(`${API_URL}/progreso-educativo/1`).flush({ modulos: [] });
    await fixture.whenStable();
    expect(raiz.querySelector('.bloque--flujo[aria-busy="true"] app-esqueleto')).not.toBeNull();
    expect(raiz.querySelector('.visualmente-oculto[role="status"]')?.textContent).toBe('Cargando…');
    expect(raiz.querySelector('.primeros-pasos')).toBeNull();

    servicio.cargando.set(false);
    await fixture.whenStable();
    expect(raiz.querySelector('.bloque--flujo[aria-busy="true"]')).toBeNull();
    expect(raiz.querySelector('.primeros-pasos')).not.toBeNull();
  });

  it('conserva las cinco tarjetas y muestra un estado vacío en cada una', async () => {
    http.expectOne(`${API_URL}/progreso-educativo/1`).flush({ modulos: [] });
    await fixture.whenStable();
    const raiz: HTMLElement = fixture.nativeElement;
    const tarjetas = Array.from(raiz.querySelectorAll('.panel > section.tarjeta-foco:not(.primeros-pasos)'));
    expect(tarjetas.map((tarjeta) => tarjeta.querySelector('h2')?.textContent)).toEqual([
      'Resumen del mes',
      'Gastos por categoría',
      'Metas más cercanas',
      'Portafolio',
      'Últimos movimientos',
    ]);
    expect(tarjetas.every((tarjeta) => tarjeta.querySelector('app-estado-vacio a'))).toBe(true);
    expect(raiz.querySelector('app-columnas')).toBeNull();
  });

  it('usa la cifra animada solo en el saldo del mes', async () => {
    http.expectOne(`${API_URL}/progreso-educativo/1`).flush({ modulos: [] });
    const servicio = TestBed.inject(FinanzasService);
    const fecha = new Date().toLocaleDateString('sv-SE');
    servicio.movimientos.set([
      { id: 1, concepto: 'Pago', tipo: 'ingreso', valor: 350_000, categoria: 'Salario',
        fecha, metodoPago: 'Efectivo' },
    ]);
    await fixture.whenStable();

    const raiz: HTMLElement = fixture.nativeElement;
    expect(raiz.querySelectorAll('app-cifra-animada')).toHaveLength(1);
    expect(raiz.querySelector('.saldo__cifra app-cifra-animada .visualmente-oculto')?.textContent)
      .toBe('$\u00a0350.000');
  });
});
