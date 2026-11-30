import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

import { API_URL } from './api';
import { AuthService } from './auth';
import { FinanzasService, Movimiento } from './finanzas';
import { Meta, MetasService } from './metas';
import { InversionesService } from './inversiones';

/** Finanzas del usuario de la sesión: movimientos, metas e inversiones contra el MID. */
describe('Finanzas del usuario (services)', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
    // Usuario 7 con sesión iniciada
    vi.spyOn(TestBed.inject(AuthService), 'obtenerUsuario').mockReturnValue({ id: 7, email: 'ana@test.com' } as never);
  });

  afterEach(() => http.verify());

  const arriendo: Movimiento = { id: 1, fecha: '2026-11-02', concepto: 'Arriendo', categoria: 'Vivienda', tipo: 'gasto', valor: 1200000 };

  describe('FinanzasService', () => {
    it('carga los movimientos del usuario de la sesión', () => {
      const service = TestBed.inject(FinanzasService);
      service.cargar();
      http.expectOne(`${API_URL}/movimientos/usuario/7`).flush([arriendo]);

      expect(service.movimientos()).toEqual([arriendo]);
      expect(service.gastosPorCategoria('2026-11')).toEqual([{ etiqueta: 'Vivienda', valor: 1200000 }]);
    });

    it('sin sesión no llama al MID', () => {
      vi.spyOn(TestBed.inject(AuthService), 'obtenerUsuario').mockReturnValue(null);
      TestBed.inject(FinanzasService).cargar();
      http.expectNone(`${API_URL}/movimientos/usuario/7`);
    });

    it('crear, editar y borrar actualizan la lista con lo que responde el MID', () => {
      const service = TestBed.inject(FinanzasService);
      const { id, ...datos } = arriendo;

      service.agregarMovimiento(datos).subscribe();
      const crear = http.expectOne(`${API_URL}/movimientos`);
      expect(crear.request.method).toBe('POST');
      expect(crear.request.body).toEqual(datos);
      crear.flush(arriendo, { status: 201, statusText: 'Created' });
      expect(service.movimientos()).toEqual([arriendo]);

      service.editarMovimiento(id, { ...datos, valor: 1300000 }).subscribe();
      const editar = http.expectOne(`${API_URL}/movimientos/1`);
      expect(editar.request.method).toBe('PUT');
      editar.flush({ ...arriendo, valor: 1300000 });
      expect(service.movimientos()[0].valor).toBe(1300000);

      service.eliminarMovimiento(id).subscribe();
      const borrar = http.expectOne(`${API_URL}/movimientos/1`);
      expect(borrar.request.method).toBe('DELETE');
      borrar.flush({ mensaje: 'Movimiento eliminado', id: 1 });
      expect(service.movimientos()).toEqual([]);
    });

    it('importar manda las filas en modo confirmar y vuelve a cargar la lista', () => {
      const service = TestBed.inject(FinanzasService);
      const { id: _, ...fila } = arriendo;

      service.agregarMovimientos([fila]).subscribe();
      const importar = http.expectOne(`${API_URL}/movimientos/importar`);
      expect(importar.request.body).toEqual({ id_usuario: 7, modo: 'confirmar', movimientos: [fila] });
      importar.flush({ modo: 'confirmar', validos: 1, guardados: 1, errores: [] });

      http.expectOne(`${API_URL}/movimientos/usuario/7`).flush([arriendo]);
      expect(service.movimientos().length).toBe(1);
    });

    it('si el MID falla deja el mensaje de error', () => {
      const service = TestBed.inject(FinanzasService);
      service.cargar();
      http.expectOne(`${API_URL}/movimientos/usuario/7`).flush({ error: 'crud_finanzas no respondio' }, { status: 502, statusText: 'Bad Gateway' });

      expect(service.cargando()).toBe(false);
      expect(service.error()).toBe('crud_finanzas no respondio');
    });
  });

  describe('MetasService', () => {
    const viaje: Meta = { id: 3, nombre: 'Viaje', icono: 'plane', porcentaje: 50, actual: 500000, objetivo: 1000000, cumplida: false, fechaLimite: '' };

    it('carga las metas y deja la fecha límite vacía como undefined', () => {
      const service = TestBed.inject(MetasService);
      service.cargar();
      http.expectOne(`${API_URL}/metas/usuario/7`).flush({ metas: [viaje], total_ahorrado: 500000 });

      expect(service.metas()[0].fechaLimite).toBeUndefined();
    });

    it('abonar suma con PUT /abono y recalcula el porcentaje', () => {
      const service = TestBed.inject(MetasService);
      service.metas.set([viaje]);

      service.abonar(viaje, 500000).subscribe();
      const abono = http.expectOne(`${API_URL}/metas/3/abono`);
      expect(abono.request.body).toEqual({ valor: 500000 });
      abono.flush({ id: 3, actual: 1000000, objetivo: 1000000 });

      expect(service.metas()[0]).toMatchObject({ actual: 1000000, porcentaje: 100, cumplida: true });
    });

    it('editar manda la meta completa con los cambios', () => {
      const service = TestBed.inject(MetasService);
      service.metas.set([viaje]);

      service.editarMeta(viaje, { objetivo: 2000000 }).subscribe();
      const editar = http.expectOne(`${API_URL}/metas/3`);
      expect(editar.request.body).toMatchObject({ nombre: 'Viaje', actual: 500000, objetivo: 2000000 });
      editar.flush({ ...viaje, objetivo: 2000000, porcentaje: 25 });

      expect(service.metas()[0].porcentaje).toBe(25);
    });
  });

  describe('InversionesService', () => {
    it('arma la gráfica mensual con el historial guardado', () => {
      const service = TestBed.inject(InversionesService);
      service.cargar();
      http.expectOne(`${API_URL}/inversiones/usuario/7`).flush({
        inversiones: [{ id: 1, nombre: 'CDT', monto: 1000000, rendimiento: 50000, riesgo: 'Bajo', duracion: '1 año' }],
        grafica: [
          { fecha: '2026-09-15', valor: 1000000 },
          { fecha: '2026-11-03', valor: 1050000 },
        ],
      });

      expect(service.valorActual()).toBe(1050000);
      // Octubre no tiene registro: toma el valor de septiembre
      expect(service.historial(3, new Date(2026, 10, 20)).map((p) => p.valor)).toEqual([1000000, 1000000, 1050000]);
    });

    it('sin historial no inventa la gráfica', () => {
      const service = TestBed.inject(InversionesService);
      service.cargar();
      http.expectOne(`${API_URL}/inversiones/usuario/7`).flush({ inversiones: null, grafica: null });

      expect(service.inversiones()).toEqual([]);
      expect(service.historial(6)).toEqual([]);
    });
  });
});
