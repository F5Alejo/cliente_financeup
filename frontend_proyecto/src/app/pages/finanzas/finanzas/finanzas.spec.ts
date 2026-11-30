import { FinanzasService } from '../../../services/finanzas';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';

import { FinanzasComponent } from './finanzas';

describe('Finanzas', () => {
  let component: FinanzasComponent;
  let fixture: ComponentFixture<FinanzasComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FinanzasComponent],
      // Rutas vacías: RouterLink necesita el router y '**' absorbe navegaciones como /login.
      providers: [provideRouter([{ path: '**', children: [] }]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(FinanzasComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('muestra el esqueleto mientras se consulta la lista inicial', async () => {
    const servicio = TestBed.inject(FinanzasService);
    const raiz: HTMLElement = fixture.nativeElement;
    servicio.cargando.set(true);
    await fixture.whenStable();
    expect(raiz.querySelector('.bloque--flujo[aria-busy="true"] app-esqueleto')).not.toBeNull();
    expect(raiz.querySelector('.visualmente-oculto[role="status"]')?.textContent).toBe('Cargando…');

    servicio.cargando.set(false);
    await fixture.whenStable();
    expect(raiz.querySelector('.bloque--flujo[aria-busy="true"]')).toBeNull();
  });

  it('conserva las cinco tarjetas y muestra un estado vacío en cada una', () => {
    const raiz: HTMLElement = fixture.nativeElement;
    const tarjetas = Array.from(raiz.querySelectorAll('.panel > section.tarjeta-foco'));
    expect(tarjetas.map((tarjeta) => tarjeta.querySelector('h2')?.textContent)).toEqual([
      'Resumen del mes',
      'Gastos por categoría',
      'Metas más cercanas',
      'Portafolio',
      'Últimos movimientos',
    ]);
    expect(tarjetas.every((tarjeta) => tarjeta.querySelector('.vacio'))).toBe(true);
    expect(raiz.querySelector('app-columnas')).toBeNull();
  });

  it('usa la cifra animada solo en el saldo del mes', async () => {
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
