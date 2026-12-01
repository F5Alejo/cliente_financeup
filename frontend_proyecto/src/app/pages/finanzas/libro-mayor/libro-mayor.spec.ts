import { FinanzasService } from '../../../services/finanzas';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { LibroMayorComponent } from './libro-mayor';

describe('LibroMayor', () => {
  let fixture: ComponentFixture<LibroMayorComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LibroMayorComponent],
      // Rutas vacías: RouterLink necesita el router y '**' absorbe navegaciones como /login.
      providers: [provideRouter([{ path: '**', children: [] }]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(LibroMayorComponent);
    await fixture.whenStable();
  });

  it('ofrece registrar el primer movimiento desde la lista vacía', async () => {
    const raiz: HTMLElement = fixture.nativeElement;
    expect(raiz.querySelector('main')).toBeNull();
    const estado = raiz.querySelector('.bloque--movimientos app-estado-vacio');
    expect(estado?.textContent).toContain('Aún no tienes movimientos.');
    estado?.querySelector('button')?.click();
    await fixture.whenStable();
    expect(raiz.querySelector('[role="dialog"]')).not.toBeNull();
  });

  it('muestra el esqueleto mientras se consulta la lista inicial', async () => {
    const servicio = TestBed.inject(FinanzasService);
    const raiz: HTMLElement = fixture.nativeElement;
    servicio.cargando.set(true);
    await fixture.whenStable();
    expect(raiz.querySelector('tbody[aria-busy="true"] app-esqueleto')).not.toBeNull();
    expect(raiz.querySelector('.visualmente-oculto[role="status"]')?.textContent).toBe('Cargando…');

    servicio.cargando.set(false);
    await fixture.whenStable();
    expect(raiz.querySelector('tbody[aria-busy="true"]')).toBeNull();
  });

  it('conserva la lectura «Faltó» e informa el monto final en la cifra animada', async () => {
    TestBed.inject(FinanzasService).movimientos.set([
      { id: 1, concepto: 'Compra', tipo: 'gasto', valor: 65_000, categoria: 'Alimentación',
        fecha: new Date().toLocaleDateString('sv-SE'), metodoPago: 'Efectivo' },
    ]);
    await fixture.whenStable();

    const raiz: HTMLElement = fixture.nativeElement;
    const saldo = raiz.querySelector('app-cifra-animada');
    expect(raiz.querySelectorAll('app-cifra-animada')).toHaveLength(1);
    expect(saldo?.closest('div')?.querySelector('dt')?.textContent).toBe('Faltó');
    expect(saldo?.querySelector('.visualmente-oculto')?.textContent).toBe('$\u00a065.000');
  });
});
